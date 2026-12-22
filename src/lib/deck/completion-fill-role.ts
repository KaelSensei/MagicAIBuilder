/**
 * "Fill this role" on the completion page: the slots skipped for one job take a card again (I-76
 * requirement 7.2).
 *
 * Deck building, pure. It changes the player's choices and writes nothing; the page then shows the
 * same summary as for any other choice.
 *
 * @module deck/completion-fill-role
 */
import type { CompletionAnswer } from "./completion-answer";
import {
  reviewCompletion,
  type ReviewedCard,
  type ReviewedSlot,
  type SlotChoices,
} from "./completion-review";
import type { SlotRole } from "./slot-roles";

/**
 * The card a skipped slot takes back: its top pick, else the best one the other slots leave room for.
 *
 * @returns undefined when no card of the slot fits any more
 */
export function cardToPutBack({
  id,
  card,
  canPutBack,
  alternatives,
}: ReviewedSlot): ReviewedCard | undefined {
  const free = canPutBack ? [card, ...alternatives] : alternatives;
  return free.find(({ scryfallId }) => scryfallId === id) ?? free[0];
}

/**
 * Fills every slot skipped for a job, one after another, so that two of them never take the same
 * card. A card the player swapped in stays.
 *
 * @param answer - the server's proposal
 * @param choices - the player's choices so far
 * @param job - the job to fill
 * @returns the choices with those slots filled
 */
export function withRoleFilled(
  answer: CompletionAnswer,
  choices: SlotChoices,
  job: SlotRole
): SlotChoices {
  return answer.lines
    .filter((line) => line.job === job)
    .reduce((filled, { scryfallId }) => {
      const slot = reviewCompletion(answer, filled).slots.find(
        ({ id }) => id === scryfallId
      );
      if (slot?.isSkipped !== true) return filled;
      const back = cardToPutBack(slot);
      return back === undefined
        ? filled
        : new Map(filled).set(scryfallId, {
            cardId: back.scryfallId,
            isSkipped: false,
          });
    }, choices);
}
