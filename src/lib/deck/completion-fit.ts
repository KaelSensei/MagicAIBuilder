/**
 * Which cards of a completion no longer fit its deck (I-76 requirement 8.3): the proposal's own rule
 * (`candidateRefusal`) again, for several cards at once.
 *
 * Deck building, pure. Two callers judge a write with it: `completion-write-check.ts`, for cards
 * added one by one, and `completion-change-set.ts`, for a whole proposal. Not responsible for:
 * ownership, or two-card combos (`completion-combo-guard.ts`).
 *
 * @module deck/completion-fit
 */
import type { ScryfallCard } from "@/lib/scryfall/types";
import { withCard } from "./completion-ranking";
import { candidateRefusal } from "./legal-candidate";
import type { Deck } from "./types";

/**
 * @param cards - the cards in the order of the write; each is judged beside the ones before it that
 *   fit, so two cannot share the last free place
 * @param deck - the deck they join, judged at its target bracket
 * @returns the cards a rule keeps out, in the order given
 */
export function misfitsAmong(
  cards: readonly ScryfallCard[],
  deck: Deck
): readonly ScryfallCard[] {
  let completed = deck;
  return cards.filter((card) => {
    if (candidateRefusal(card, completed, deck.targetBracket) !== null) {
      return true;
    }
    completed = withCard(completed, card);
    return false;
  });
}
