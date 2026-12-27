/**
 * Swaps one card of the deck for an owned one, as one reviewed change set (I-76 requirement 9.3).
 *
 * Deck building, browser use case over `POST /api/decks/[id]/change-sets`. Not responsible for:
 * choosing the card (`propose-substitute.ts`), the player's words, or the undo (`useChangeSetUndo`).
 *
 * @module deck/swap-for-owned
 */
import {
  applySubstituteChangeSet,
  type SubstituteToApply,
} from "@/lib/db/change-set-api";
import { logger } from "@/lib/logger";
import { applyFailureOf, type AddCompletionOutcome } from "./add-completion";
import type { ChangeSetAnswer } from "./change-set/change-set-answer";

/** How a swap ended; every kind but `swapped` and `unsure` wrote nothing (`AddCompletionOutcome`). */
export type SwapOutcome =
  | { readonly kind: "swapped"; readonly changeSet: ChangeSetAnswer }
  | { readonly kind: Exclude<AddCompletionOutcome["kind"], "added"> };

/**
 * It never rejects: each failure is an outcome, and its error goes to the log.
 *
 * @param swap - the row, the owned printing, and the version and rule of the proposal
 */
export async function swapForOwned(
  deckId: string,
  swap: SubstituteToApply
): Promise<SwapOutcome> {
  try {
    const answer = await applySubstituteChangeSet(deckId, swap);
    return answer.kind === "applied"
      ? { kind: "swapped", changeSet: answer.changeSet }
      : { kind: answer.kind };
  } catch (error) {
    logger.error("Card not swapped", "swapForOwned", error);
    return { kind: applyFailureOf(error) };
  }
}
