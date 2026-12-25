/**
 * Saves one deck on the device (I-19 slices 2 and 5).
 *
 * A use case over ports, in two steps. `plan` reads the deck and tells what a
 * download will cost before anything is written. `save` writes a new copy
 * beside the former one and puts it in place in one step at the end, so a
 * failure, a cancel or a closed tab leaves the former copy as it was. One deck
 * is saved at a time: a new copy takes the place of any other.
 *
 * @module offline/save-deck
 */
import type { ApiDeck } from "@/lib/db/deck-api";
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { SessionAnswer } from "./access";
import {
  OFFLINE_COPY_FORMAT,
  type OfflineCopy,
  type OfflineCopyDraft,
  type OfflineFile,
} from "./copy-store";
import { offlineDeckOf, pictureUrlsOf, type OfflineDeck } from "./offline-deck";
import { runPooled } from "./run-pooled";
import { createSavedCopy, type SavedCopyDeps } from "./saved-copy";

/**
 * The size of one picture, for the estimate. Scryfall's `grid` WebP
 * (488 × 680), the size the app shows a whole card at and the one that
 * replaced `normal`: 47 kB on average, 30 to 70 kB, over the 100 most played
 * Commander cards (measured 2026-12-25), so about 4.7 MB for a deck. `thumb`
 * (146 × 204), the former `small`, takes 0.8 MB, but its rules text cannot be
 * read; `display` (672 × 936) takes 6.7 MB for text that is already legible.
 */
export const PICTURE_BYTES = 47_000;

/**
 * The size of the page that reads the deck, for the estimate: its scripts,
 * styles and fonts. The install help page, which also carries the site's
 * header, weighs 1.5 MB unpacked (build of 2026-12-22).
 */
export const PAGE_BYTES = 1_300_000;

/** Enough at once to fill a phone's connection, and few enough to share it. */
const PICTURES_AT_ONCE = 6;

/** Why a deck was not saved. */
export type SaveRefusal =
  /** Nobody is signed in any more, or somebody else is. */
  | "signedOut"
  /** The site was not reached, or it failed. */
  | "network"
  /** The deck was deleted, or belongs to someone else. */
  | "deckGone"
  /** The browser has no room left. */
  | "storageFull"
  /** The browser cannot keep a page, or is set not to. */
  | "unsupported"
  | "cancelled";

/** What a download will do, told before it starts. */
export interface SavePlan {
  readonly deck: OfflineDeck;
  readonly accountId: string;
  /** Every picture of the deck, by address. */
  readonly pictures: readonly string[];
  /** Those the device does not hold yet. */
  readonly picturesToFetch: number;
  /** An estimate of what will be downloaded, in bytes. */
  readonly estimatedBytes: number;
  /** When a copy saved now would close unless the site is visited again. */
  readonly readableUntil: number;
  /** The deck saved now, this one or another, or null. */
  readonly current: OfflineCopy | null;
}

/** How far a download is, in pictures. */
export interface SaveProgress {
  readonly done: number;
  readonly total: number;
}

/** A refusal, with its reason. */
export interface SaveRefused {
  readonly kind: "refused";
  readonly reason: SaveRefusal;
}

/** The answer of {@link DeckSaver.plan}. */
export type PlanAnswer =
  { readonly kind: "planned"; readonly plan: SavePlan } | SaveRefused;

/** The answer of {@link DeckSaver.save}. */
export type SaveAnswer =
  { readonly kind: "saved"; readonly copy: OfflineCopy } | SaveRefused;

/** What saving a deck depends on, beside the saved copy's own needs. */
export interface SaveDeckDeps extends SavedCopyDeps {
  /** Whether this browser can keep a page and its files. */
  readonly isSupported: () => boolean;
  /** An id no other copy has. */
  readonly newCopyId: () => string;
  /** The owner's whole deck; rejects with `DeckApiError` when refused. */
  readonly fetchDeck: (deckId: string) => Promise<ApiDeck>;
  /** The offline page in one language with every file it needs, the page last. */
  readonly fetchPage: (
    locale: string,
    signal: AbortSignal
  ) => Promise<readonly OfflineFile[]>;
  /** One picture, or null when it could not be had; rejects only when aborted. */
  readonly fetchPicture: (
    url: string,
    signal: AbortSignal
  ) => Promise<Blob | null>;
  /** Resolves once the worker that opens the page without a network runs. */
  readonly startWorker: () => Promise<void>;
}

/** How to save. */
export interface SaveOptions {
  /** The language of the page to save. */
  readonly locale: string;
  readonly signal: AbortSignal;
  readonly onProgress: (progress: SaveProgress) => void;
}

/** The two steps of saving a deck, which never reject, and its deletion. */
export interface DeckSaver {
  readonly plan: (deckId: string) => Promise<PlanAnswer>;
  readonly save: (plan: SavePlan, options: SaveOptions) => Promise<SaveAnswer>;
  /** Deletes the saved copy, whichever deck it holds. */
  readonly remove: () => Promise<void>;
}

/** Stops a download with the reason to give the player. */
class Refusal extends Error {
  constructor(readonly reason: SaveRefusal) {
    super(reason);
  }
}

/** Why something failed, in terms the player can act on. */
function reasonOf(error: unknown): SaveRefusal {
  if (error instanceof Refusal) return error.reason;
  if (error instanceof DeckApiError) {
    if (error.status === 401) return "signedOut";
    return error.status === 403 || error.status === 404
      ? "deckGone"
      : "network";
  }
  const isFull =
    error instanceof DOMException && error.name === "QuotaExceededError";
  return isFull ? "storageFull" : "network";
}

/** The account signed in now. */
function accountIn(
  answer: SessionAnswer
): Extract<SessionAnswer, { kind: "signedIn" }> {
  if (answer.kind === "signedIn") return answer;
  throw new Refusal(answer.kind === "signedOut" ? "signedOut" : "network");
}

/** Reads the deck and tells what saving it takes. */
async function planOf(deps: SaveDeckDeps, deckId: string): Promise<SavePlan> {
  if (!deps.isSupported()) throw new Refusal("unsupported");
  const { accountId, expiresAt } = accountIn(await deps.askSession());
  const savedCopy = createSavedCopy(deps);
  const opened = await savedCopy.open();
  const current = opened.kind === "open" ? opened.copy : null;
  const deck = offlineDeckOf(await deps.fetchDeck(deckId));
  const pictures = [...pictureUrlsOf(deck)];
  const held = current
    ? await savedCopy.pictures(current.copyId, pictures)
    : new Map<string, Blob>();
  const picturesToFetch = pictures.length - held.size;
  return {
    deck,
    accountId,
    pictures,
    picturesToFetch,
    estimatedBytes: picturesToFetch * PICTURE_BYTES + PAGE_BYTES,
    readableUntil: expiresAt,
    current,
  };
}

/** What one download works from. */
interface Download {
  readonly plan: SavePlan;
  readonly options: SaveOptions;
}

/** The picture the former copy holds, else the site's. */
async function pictureFor(
  { leases, copies, fetchPicture }: SaveDeckDeps,
  url: string,
  signal: AbortSignal
): Promise<Blob | null> {
  const former = leases.current();
  const held = former ? await copies.picture(former.copyId, url) : null;
  return held ?? fetchPicture(url, signal);
}

/** Writes the page and the pictures; answers their size and what is missing. */
async function fill(
  deps: SaveDeckDeps,
  draft: OfflineCopyDraft,
  { plan: { pictures }, options }: Download
): Promise<Pick<OfflineCopy, "bytes" | "missingPictures">> {
  const { locale, signal, onProgress } = options;
  const total = pictures.length;
  let bytes = 0;
  let done = 0;
  let missingPictures = 0;
  onProgress({ done, total });
  for (const file of await deps.fetchPage(locale, signal)) {
    bytes += await draft.addFile(file);
  }
  await runPooled(pictures, PICTURES_AT_ONCE, async (url) => {
    signal.throwIfAborted();
    const picture = await pictureFor(deps, url, signal);
    // Awaited apart: `bytes += await` would lose what the other pictures add.
    const size = picture ? await draft.addPicture(url, picture) : 0;
    bytes += size;
    if (!picture) missingPictures += 1;
    done += 1;
    onProgress({ done, total });
  });
  if (total > 0 && missingPictures === total) throw new Refusal("network");
  return { bytes, missingPictures };
}

/** Writes the whole copy, then puts it in place of the former one. */
async function write(
  deps: SaveDeckDeps,
  {
    copyId,
    draft,
  }: { readonly copyId: string; readonly draft: OfflineCopyDraft },
  download: Download
): Promise<OfflineCopy> {
  const { plan, options } = download;
  const filled = await fill(deps, draft, download);
  const { accountId, expiresAt } = accountIn(await deps.askSession());
  if (accountId !== plan.accountId) throw new Refusal("signedOut");
  const savedAt = deps.now();
  const copy: OfflineCopy = {
    format: OFFLINE_COPY_FORMAT,
    copyId,
    accountId,
    savedAt,
    locale: options.locale,
    ...filled,
    deck: plan.deck,
  };
  await draft.finish(copy);
  options.signal.throwIfAborted();
  const isInPlace = deps.leases.commit({
    copyId,
    accountId,
    deckId: plan.deck.id,
    confirmedAt: savedAt,
    expiresAt,
  });
  if (!isInPlace) throw new Refusal("signedOut");
  return copy;
}

/** Leaves the device as it was before a download that did not end. */
async function giveUp(
  { leases, purge }: SaveDeckDeps,
  copyId: string,
  draft: OfflineCopyDraft | null
): Promise<void> {
  leases.dropTicket(copyId);
  await draft?.discard().catch(() => undefined);
  // Without a copy to open, the worker has nothing to do on this device.
  if (leases.current() === null && leases.ticket() === null) await purge();
}

/** Downloads as planned, or leaves the device as it was. */
async function saveAs(
  deps: SaveDeckDeps,
  download: Download
): Promise<SaveAnswer> {
  const { plan, options } = download;
  const copyId = deps.newCopyId();
  let draft: OfflineCopyDraft | null = null;
  try {
    const ticket = {
      id: copyId,
      accountId: plan.accountId,
      startedAt: deps.now(),
    };
    if (!deps.leases.openTicket(ticket)) throw new Refusal("unsupported");
    await deps.startWorker().catch(() => {
      throw new Refusal("unsupported");
    });
    draft = await deps.copies.begin(copyId);
    const copy = await write(deps, { copyId, draft }, download);
    // The new copy is in place: a former one that resists goes at the next page load.
    await deps.copies.keepOnly(copyId).catch(() => undefined);
    return { kind: "saved", copy };
  } catch (error) {
    await giveUp(deps, copyId, draft);
    const reason = options.signal.aborted ? "cancelled" : reasonOf(error);
    return { kind: "refused", reason };
  }
}

/**
 * Wires the use case to a device and a site.
 *
 * @param deps - the ports
 */
export function createDeckSaver(deps: SaveDeckDeps): DeckSaver {
  return {
    plan: async (deckId) => {
      try {
        return { kind: "planned", plan: await planOf(deps, deckId) };
      } catch (error) {
        return { kind: "refused", reason: reasonOf(error) };
      }
    },
    save: (plan, options) => saveAs(deps, { plan, options }),
    remove: createSavedCopy(deps).remove,
  };
}
