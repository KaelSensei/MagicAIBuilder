/**
 * The builds open in this page, and their edits on the way to the server (I-55 slice 3).
 *
 * Deck building, client application, free of React and of the network: {@link BuildEditorHost}
 * brings both. Each open build keeps its own line of edits under its own address, so an edit
 * reaches the build it was made in, whatever the player opens while it is sent.
 *
 * An edit shows at once and waits in line until the server stored it. A failure keeps it there and
 * says why; it is sent again on the next edit, when the player asks, or when the network returns.
 * Sending twice is safe: an edit names the state of a line, not a step (`build-edits.ts`).
 *
 * When the main build changed meanwhile, nothing is sent until the player has seen it: the build is
 * read again, the waiting edits are put back over it, and those that no longer fit are named.
 *
 * Not responsible for: an offline queue. The waiting edits live in this page only.
 *
 * @module deck/builds/build-editor
 */
import { createStore, type StoreApi } from "zustand/vanilla";
import type {
  DeckBuildAnswer,
  DeckBuildSummary,
} from "@/lib/db/deck-build-api";
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { BuildEdit, EditableBuild, RefusedEdit } from "./build-edit";
import { editTakingBack } from "./build-edit-undo";
import { editBuild } from "./build-edits";
import { MAX_EDITS_PER_WRITE } from "./build-limits";
import type { BuildChangeWithCard } from "./build-rows";

/** A build's address: the deck, and the build's own in it. */
export interface BuildAddress {
  readonly deckId: string;
  readonly slug: string;
}

/**
 * Why the edits are not saved.
 *
 * - `noAnswer`: the site did not answer, or failed;
 * - `mainChanged`: the main build changed; the build shown is up to date with it;
 * - `refused`: an edit cannot be made on the build as stored; the build shown is what is stored;
 * - `gone`: the build, or its deck, was deleted.
 */
export type BuildSavingFailure =
  "noAnswer" | "signedOut" | "tooMany" | "mainChanged" | "refused" | "gone";

/** A build on screen, or left with edits still on their way. */
export interface OpenBuild extends Omit<DeckBuildAnswer, "changes"> {
  /** The changes as the server stored them. */
  readonly saved: readonly BuildChangeWithCard[];
  /** The edits not stored yet, oldest first; shown already. */
  readonly waiting: readonly BuildEdit[];
  readonly failure: BuildSavingFailure | null;
  /** The cards of the edits that no longer fit the build, and were dropped. */
  readonly dropped: readonly string[];
  /** The same for edits made together, dropped whole for the one named. */
  readonly droppedTogether: readonly string[];
  /** The edits that take the last ones back, oldest first. */
  readonly undo: readonly BuildEdit[];
}

/** Where a build stands in the page. */
export type BuildEntry =
  | { readonly kind: "loading" }
  | { readonly kind: "failed"; readonly isSignedOut: boolean }
  | { readonly kind: "gone" }
  | { readonly kind: "open"; readonly build: OpenBuild };

/** What the editor needs of the page. */
export interface BuildEditorHost {
  /** Null when there is no build at that address. */
  readonly read: (address: BuildAddress) => Promise<DeckBuildAnswer | null>;
  readonly save: (
    build: { readonly deckId: string; readonly buildId: string },
    edits: {
      readonly edits: readonly BuildEdit[];
      readonly mainFingerprint: string;
    }
  ) => Promise<readonly BuildChangeWithCard[]>;
  /** Lets the presses that follow each other closely leave in one request. */
  readonly pause: () => Promise<void>;
  /** Edits of the build could not be saved. */
  readonly onFailure: (address: BuildAddress) => void;
}

/** The entries, by {@link buildKey}. */
export type BuildEntries = Readonly<Record<string, BuildEntry>>;

/** The page's builds, and what a player does to them. */
export interface BuildEditor {
  readonly entries: StoreApi<BuildEntries>;
  /** Reads the build, unless edits of it still wait here. */
  readonly open: (address: BuildAddress) => Promise<void>;
  /** @returns why nothing changed, or null */
  readonly edit: (address: BuildAddress, edit: BuildEdit) => RefusedEdit | null;
  /** The same for a detail of the last edit that no undo should name, such as its printing. */
  readonly complete: (address: BuildAddress, edit: BuildEdit) => void;
  /** Takes the last edit back. */
  readonly undo: (address: BuildAddress) => RefusedEdit | null;
  /** Sends the waiting edits now. */
  readonly retry: (address: BuildAddress) => void;
  /** Drops the edits that wait, and shows what is stored. */
  readonly dropWaiting: (address: BuildAddress) => void;
  /** Shows a detail of the build that is stored already. */
  readonly describe: (
    address: BuildAddress,
    details: Partial<
      Pick<DeckBuildSummary, "name" | "targetBracket" | "manualBracket">
    >
  ) => void;
  /** Forgets a build the player deleted. */
  readonly forget: (address: BuildAddress) => void;
}

/** One key for one address. */
export const buildKey = ({ deckId, slug }: BuildAddress): string =>
  `${deckId}/${slug}`;

/** The build with its waiting edits in place, as the screen shows it. */
export function shownBuild(build: OpenBuild): EditableBuild {
  const { main, format, saved, waiting } = build;
  const edited = editBuild({ main, format, changes: saved }, waiting);
  const changes = edited.kind === "edited" ? edited.changes : saved;
  return { main, format, changes };
}

const failureOf = (error: unknown): BuildSavingFailure => {
  const status = error instanceof DeckApiError ? error.status : null;
  switch (status) {
    case 401:
      return "signedOut";
    case 404:
      return "gone";
    case 409:
      return "mainChanged";
    case 400:
    case 413:
    case 422:
      return "refused";
    case 429:
      return "tooMany";
    default:
      return "noAnswer";
  }
};

const openBuildOf = (answer: DeckBuildAnswer): OpenBuild => {
  const { changes, ...build } = answer;
  return {
    ...build,
    saved: changes.map(({ change, card }) => ({ change, card })),
    waiting: [],
    failure: null,
    dropped: [],
    droppedTogether: [],
    undo: [],
  };
};

/** Puts edits back over a build read again; those that no longer fit are named. */
function putBack(fresh: OpenBuild, edits: readonly BuildEdit[]): OpenBuild {
  const waiting: BuildEdit[] = [];
  const dropped = new Set<string>();
  const droppedTogether = new Set<string>();
  for (const edit of edits) {
    const result = editBuild(shownBuild({ ...fresh, waiting }), [edit]);
    if (result.kind === "edited") waiting.push(edit);
    else if (edit.kind === "together") droppedTogether.add(result.subject);
    else dropped.add(result.subject);
  }
  return {
    ...fresh,
    waiting,
    dropped: [...dropped],
    droppedTogether: [...droppedTogether],
  };
}

/** The edits of the next request. Those made together leave alone: they may fill it (I-55 3.5). */
function nextToSend(waiting: readonly BuildEdit[]): readonly BuildEdit[] {
  const at = waiting.findIndex(({ kind }) => kind === "together");
  if (at === 0) return waiting.slice(0, 1);
  return waiting.slice(
    0,
    Math.min(MAX_EDITS_PER_WRITE, at < 0 ? Infinity : at)
  );
}

const NOTHING_DROPPED = { dropped: [], droppedTogether: [] } as const;

class OpenBuilds implements BuildEditor {
  readonly entries = createStore<BuildEntries>(() => ({}));
  private readonly sending = new Set<string>();

  constructor(private readonly host: BuildEditorHost) {}

  private put(address: BuildAddress, entry: BuildEntry): void {
    this.entries.setState({ [buildKey(address)]: entry });
  }

  private buildAt(address: BuildAddress): OpenBuild | null {
    const entry = this.entries.getState()[buildKey(address)];
    return entry?.kind === "open" ? entry.build : null;
  }

  private update(address: BuildAddress, facts: Partial<OpenBuild>): void {
    const build = this.buildAt(address);
    if (build)
      this.put(address, { kind: "open", build: { ...build, ...facts } });
  }

  readonly open = async (address: BuildAddress): Promise<void> => {
    if (this.buildAt(address)?.waiting.length) return;
    const loading: BuildEntry = { kind: "loading" };
    this.put(address, loading);
    let entry: BuildEntry;
    try {
      const answer = await this.host.read(address);
      entry = answer
        ? { kind: "open", build: openBuildOf(answer) }
        : { kind: "gone" };
    } catch (error) {
      const failure = failureOf(error);
      entry =
        failure === "gone"
          ? { kind: "gone" }
          : { kind: "failed", isSignedOut: failure === "signedOut" };
    }
    // A later opening has its own answer.
    if (this.entries.getState()[buildKey(address)] === loading) {
      this.put(address, entry);
    }
  };

  private apply(
    address: BuildAddress,
    edit: BuildEdit,
    undoAfter: (build: OpenBuild) => readonly BuildEdit[]
  ): RefusedEdit | null {
    const build = this.buildAt(address);
    if (!build) return null;
    const result = editBuild(shownBuild(build), [edit]);
    if (result.kind === "refused") {
      return { reason: result.reason, subject: result.subject };
    }
    this.update(address, {
      waiting: [...build.waiting, edit],
      undo: undoAfter(build),
    });
    // The player has not answered yet what to do with the edits made on another main build.
    if (build.failure !== "mainChanged") void this.send(address);
    return null;
  }

  readonly edit = (address: BuildAddress, edit: BuildEdit) =>
    this.apply(address, edit, (build) => {
      const back = editTakingBack(shownBuild(build), edit);
      return back ? [...build.undo, back] : build.undo;
    });

  readonly complete = (address: BuildAddress, edit: BuildEdit): void => {
    this.apply(address, edit, ({ undo }) => undo);
  };

  readonly undo = (address: BuildAddress): RefusedEdit | null => {
    const last = this.buildAt(address)?.undo.at(-1);
    if (!last) return null;
    const refusal = this.apply(address, last, ({ undo }) => undo.slice(0, -1));
    // One that no longer fits would hide those before it.
    if (refusal) this.update(address, { undo: [] });
    return refusal;
  };

  readonly retry = (address: BuildAddress): void => {
    void this.send(address);
  };

  readonly dropWaiting = (address: BuildAddress): void => {
    this.update(address, {
      waiting: [],
      undo: [],
      failure: null,
      ...NOTHING_DROPPED,
    });
  };

  readonly describe: BuildEditor["describe"] = (address, details) => {
    const build = this.buildAt(address)?.build;
    if (build) this.update(address, { build: { ...build, ...details } });
  };

  readonly forget = (address: BuildAddress): void => {
    const { [buildKey(address)]: _forgotten, ...others } =
      this.entries.getState();
    this.entries.setState(others, true);
  };

  /** Sends what waits, one request after the other, until nothing does or one fails. */
  private async send(address: BuildAddress): Promise<void> {
    const key = buildKey(address);
    if (this.sending.has(key)) return;
    this.sending.add(key);
    try {
      await this.host.pause();
      let build = this.buildAt(address);
      while (build && build.waiting.length > 0) {
        await this.sendNext(address, build);
        build = this.buildAt(address);
        if (build?.failure) return;
      }
    } finally {
      this.sending.delete(key);
    }
  }

  private async sendNext(
    address: BuildAddress,
    { build, mainFingerprint, waiting }: OpenBuild
  ): Promise<void> {
    const edits = nextToSend(waiting);
    this.update(address, { failure: null, ...NOTHING_DROPPED });
    try {
      const saved = await this.host.save(
        { deckId: address.deckId, buildId: build.id },
        { edits, mainFingerprint }
      );
      const now = this.buildAt(address);
      this.update(address, {
        saved,
        // Edits made meanwhile stay in line; dropped ones are not brought back.
        waiting: now?.waiting.filter((edit) => !edits.includes(edit)) ?? [],
      });
    } catch (error) {
      await this.stop(address, failureOf(error));
    }
  }

  private async stop(
    address: BuildAddress,
    failure: BuildSavingFailure
  ): Promise<void> {
    if (failure === "mainChanged" || failure === "refused") {
      await this.readAgain(address, failure);
    } else this.update(address, { failure });
    if (this.buildAt(address)?.failure) this.host.onFailure(address);
  }

  private async readAgain(
    address: BuildAddress,
    failure: BuildSavingFailure
  ): Promise<void> {
    try {
      const answer = await this.host.read(address);
      const waiting = this.buildAt(address)?.waiting ?? [];
      if (!answer) return this.update(address, { failure: "gone" });
      const build = putBack(openBuildOf(answer), waiting);
      this.update(address, { ...build, failure });
    } catch (error) {
      this.update(address, { failure: failureOf(error) });
    }
  }
}

/** @param host - the page's side: the two requests, and what the player is told */
export const createBuildEditor = (host: BuildEditorHost): BuildEditor =>
  new OpenBuilds(host);
