/**
 * Takes a reviewed change set back from the builder's Undo (I-57 requirement 4.4).
 *
 * Deck building, browser. The store loads it with the first such undo, so its client stays out of
 * the builder's first load. A dialog that shows what an undo would do uses the client itself.
 *
 * @module deck/change-set-undo
 */
import { revertChangeSet } from "@/lib/db/change-set-api";
import { DeckApiError } from "@/lib/db/deck-api-answer";

/** The change set, and the deck version the store holds. */
export interface ChangeSetToUndo {
  readonly deckId: string;
  readonly changeSetId: string;
  /** Absent when the store holds none: the server then refuses, and the deck is read again. */
  readonly expectedVersion?: number;
}

/**
 * @returns the names of the cards left as they are, because the player changed them since
 * @throws {DeckApiError} when the route refuses; 409, as for any stale write, when the deck is not at
 *   the version named: nothing is undone then
 */
export async function takeChangeSetBack({
  deckId,
  changeSetId,
  expectedVersion = 0,
}: ChangeSetToUndo): Promise<readonly string[]> {
  const answer = await revertChangeSet(deckId, changeSetId, expectedVersion);
  if (answer.kind === "changed") throw new DeckApiError("undoChangeSet", 409);
  return answer.kept.map(({ name }) => name);
}
