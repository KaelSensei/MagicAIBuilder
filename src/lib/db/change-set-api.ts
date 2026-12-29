/**
 * Browser client of a deck's reviewed change sets, `/api/decks/[id]/change-sets` (I-58 slice 16).
 *
 * Deck building. The refusals a player can act on are values; any other failure rejects with a
 * {@link DeckApiError}, as the deck client does.
 *
 * @module db/change-set-api
 */
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { BasicLandCount } from "@/lib/deck/basic-land-split";
import type {
  ChangeSetAnswer,
  NewestChangeSetAnswer,
  RevertibleAnswer,
} from "@/lib/deck/change-set/change-set-answer";
import type {
  RevertPreview,
  RevertResult,
} from "@/lib/deck/change-set/change-set-use-cases";

/**
 * Longest wait for an apply. Longer than a card write: the server may read every card from Scryfall
 * and the combos from Commander Spellbook before it writes.
 */
const APPLY_TIMEOUT_MS = 45_000;
const REVERT_TIMEOUT_MS = 15_000;

/** What the player kept of a proposal, as the route reads it. */
export interface CompletionToApply {
  /** The deck version reviewed. */
  readonly expectedVersion: number;
  readonly snapshotName: string;
  readonly ruleVersion: number;
  /** Printings, one copy each. */
  readonly cards: readonly string[];
  readonly basics: readonly BasicLandCount[];
}

/** One swap for an owned card, as the route reads it. */
export interface SubstituteToApply extends Pick<
  CompletionToApply,
  "expectedVersion" | "snapshotName" | "ruleVersion"
> {
  /** The deck row replaced. */
  readonly cardId: string;
  /** The owned printing that takes its place. */
  readonly scryfallId: string;
}

/** `items` are the printings and basic land names that stopped it; nothing was written then. */
export type ApplyAnswer =
  | { readonly kind: "applied"; readonly changeSet: ChangeSetAnswer }
  | {
      readonly kind: "refused" | "noData";
      readonly items: readonly string[];
    };

/** The revert is done, or what it would do to the deck as it is now. */
export type RevertAnswer = Exclude<
  RevertResult,
  { readonly kind: "not-found" }
>;

/** The query key of a deck's newest change set. */
export const newestChangeSetKey = (deckId: string): readonly string[] => [
  "deck-change-set",
  deckId,
];

const changeSetsUrl = (deckId: string) =>
  `/api/decks/${encodeURIComponent(deckId)}/change-sets`;

const post = (url: string, body: object, timeoutMs: number) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

/**
 * Applies what the player kept of a completion proposal, all of it or nothing.
 *
 * @throws {DeckApiError} when the route refuses or fails otherwise; 409 when the deck is not the one
 *   reviewed
 */
export const applyCompletionChangeSet = (
  deckId: string,
  completion: CompletionToApply
): Promise<ApplyAnswer> => apply(deckId, { kind: "completion", ...completion });

/**
 * Swaps one card of the main deck for an owned one; the card replaced goes to Considering.
 *
 * @throws {DeckApiError} as {@link applyCompletionChangeSet}
 */
export const applySubstituteChangeSet = (
  deckId: string,
  substitute: SubstituteToApply
): Promise<ApplyAnswer> => apply(deckId, { kind: "substitute", ...substitute });

async function apply(deckId: string, body: object): Promise<ApplyAnswer> {
  const response = await post(changeSetsUrl(deckId), body, APPLY_TIMEOUT_MS);
  if (response.ok) return { kind: "applied", changeSet: await response.json() };
  if (response.status === 422 || response.status === 424) {
    const { items }: { items: readonly string[] } = await response.json();
    return { kind: response.status === 422 ? "refused" : "noData", items };
  }
  throw new DeckApiError("applyChangeSet", response.status);
}

/**
 * Takes a change set back, unless the deck is no longer at `expectedVersion`: nothing is written
 * then, and the answer previews what a revert would do.
 *
 * @throws {DeckApiError} when the route refuses or fails; 404 when the change set is gone
 */
export async function revertChangeSet(
  deckId: string,
  changeSetId: string,
  expectedVersion: number
): Promise<RevertAnswer> {
  const response = await post(
    `${changeSetsUrl(deckId)}/${encodeURIComponent(changeSetId)}/revert`,
    { expectedVersion },
    REVERT_TIMEOUT_MS
  );
  if (response.ok) {
    const { kept }: { kept: RevertPreview["kept"] } = await response.json();
    return { kind: "reverted", kept };
  }
  if (response.status === 409) {
    const { preview }: { preview: RevertPreview } = await response.json();
    return { kind: "changed", preview };
  }
  throw new DeckApiError("revertChangeSet", response.status);
}

/**
 * The deck's newest change set that can be taken back, or null.
 *
 * @throws {DeckApiError} when the route refuses or fails
 */
export async function readNewestChangeSet(
  deckId: string
): Promise<RevertibleAnswer | null> {
  const response = await fetch(changeSetsUrl(deckId), {
    signal: AbortSignal.timeout(REVERT_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new DeckApiError("readNewestChangeSet", response.status);
  }
  const { newest }: NewestChangeSetAnswer = await response.json();
  return newest;
}
