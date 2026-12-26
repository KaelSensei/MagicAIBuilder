/**
 * Sends a precon's box to the player's collection, or takes it back, and shows
 * the collection as it is then (I-17, "I bought this precon").
 *
 * Collection context, client. Each action reads the stored collection first:
 * its counts are what the server checks before it writes, so a repeated request
 * is refused. It reads it again afterwards, which is what the page shows next
 * and, after a lost answer, the only way to know whether the box was stored. A
 * box is written whole or not at all, so finding every count there means it was.
 *
 * @module collection/precon-box/save-box
 */
import {
  refreshCollection,
  showStoredCollection,
} from "@/lib/collection/import/save-import";
import { isSessionEnded } from "@/lib/collection/request-refusal";
import {
  useCollectionStore,
  whileCollectionSyncs,
} from "@/lib/collection/store";
import type { CollectionCard } from "@/lib/collection/types";
import { isRecord } from "@/lib/guards";
import { logger } from "@/lib/logger";
import {
  countsAfterAdding,
  countsAfterTakingBack,
  countsOf,
  holdsBox,
  type CopyCounts,
} from "./box-copies";
import type { PreconBoxRequest, PreconRef } from "./box-request";

/** Why nothing was written; after `unknown`, whether it was could not be read. */
export type BoxRefusal =
  | "collection-changed"
  | "collection-full"
  | "signed-out"
  | "failed"
  | "unknown";

/** What became of an add. */
export type BoxAdded =
  /** `before` is what {@link takeBack} needs to undo it. */
  | { readonly status: "added"; readonly before: CopyCounts }
  /** The collection holds the whole box already: the player says whether they own a second one. */
  | { readonly status: "already-held" }
  | { readonly status: BoxRefusal };

/** What became of an undo. */
export type BoxTakenBack =
  | { readonly status: "taken-back"; readonly copies: number }
  | { readonly status: BoxRefusal };

/** One published list and the copies it holds (`boxOf`). */
export interface PreconBox {
  readonly ref: PreconRef;
  readonly copies: CopyCounts;
}

/**
 * Adds the box. Never rejects.
 *
 * @param options.evenIfHeld - the player said that they own another box
 */
export function addToCollection(
  { ref, copies: box }: PreconBox,
  { evenIfHeld }: { readonly evenIfHeld: boolean }
): Promise<BoxAdded> {
  return onStoredCollection(async (owned) => {
    if (!evenIfHeld && holdsBox(box, owned)) return { status: "already-held" };
    const before = countsOf(box, owned);
    const status = await write({
      box,
      request: { action: "add", ...ref, before: [...before] },
      from: before,
      to: countsAfterAdding(box, before),
    });
    return status === "saved" ? { status: "added", before } : { status };
  });
}

/**
 * Takes the box back, by the rule of `countsAfterTakingBack`. Never rejects.
 *
 * @param before - what the add answered
 */
export function takeBack(
  { ref, copies: box }: PreconBox,
  before: CopyCounts
): Promise<BoxTakenBack> {
  return onStoredCollection(async (owned) => {
    const now = countsOf(box, owned);
    const to = countsAfterTakingBack(box, before, now);
    const copies = totalOf(now) - totalOf(to);
    if (copies === 0) return { status: "taken-back", copies };
    const status = await write({
      box,
      request: {
        action: "take-back",
        ...ref,
        before: [...before],
        now: [...now],
      },
      from: now,
      to,
    });
    return status === "saved" ? { status: "taken-back", copies } : { status };
  });
}

function totalOf(counts: CopyCounts): number {
  return [...counts.values()].reduce((sum, copies) => sum + copies, 0);
}

/** Runs `work` on the collection as the server stores it now. */
function onStoredCollection<Result>(
  work: (owned: readonly CollectionCard[]) => Promise<Result>
): Promise<Result | { readonly status: "signed-out" | "failed" }> {
  return whileCollectionSyncs(async () => {
    let owned: readonly CollectionCard[];
    try {
      owned = await showStoredCollection();
    } catch (error) {
      logger.error("Collection read failed", "precon box", error);
      return { status: isSessionEnded(error) ? "signed-out" : "failed" };
    }
    return work(owned);
  });
}

/** One request, with the counts it starts from and the ones it leaves. */
interface BoxWrite {
  readonly box: CopyCounts;
  readonly request: PreconBoxRequest;
  readonly from: CopyCounts;
  readonly to: CopyCounts;
}

async function write({
  box,
  request,
  from,
  to,
}: BoxWrite): Promise<"saved" | BoxRefusal> {
  const answer = await postBox(request);
  if (answer === "signed-out") return answer;
  const owned = await refreshCollection();
  if (answer === "saved") {
    if (owned === null) useCollectionStore.setState({ loadError: true });
    return answer;
  }
  const isAt = (counts: CopyCounts): boolean =>
    owned !== null && areEqual(box, countsOf(box, owned), counts);
  const mayBeStored = answer === "lost" || answer === "collection-changed";
  if (mayBeStored && isAt(to)) return "saved";
  if (answer !== "lost") return answer;
  return isAt(from) ? "failed" : "unknown";
}

function areEqual(box: CopyCounts, a: CopyCounts, b: CopyCounts): boolean {
  return [...box.keys()].every((id) => (a.get(id) ?? 0) === (b.get(id) ?? 0));
}

/** The server's answer; `lost` when none came, so the box may be stored. */
async function postBox(
  request: PreconBoxRequest
): Promise<"saved" | "lost" | Exclude<BoxRefusal, "unknown">> {
  try {
    const response = await fetch("/api/collection/precon", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    if (response.ok) return "saved";
    if (response.status === 401) return "signed-out";
    // A gateway answers these when the function ran too long: its write may be stored.
    if (response.status === 502 || response.status === 504) return "lost";
    const body: unknown = await response.json().catch(() => null);
    const reason = isRecord(body) ? body.reason : null;
    if (reason === "collection-changed" || reason === "collection-full") {
      return reason;
    }
    return "failed";
  } catch (error) {
    logger.error("Precon box request failed", "postBox", error);
    return "lost";
  }
}
