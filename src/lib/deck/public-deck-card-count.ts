/**
 * The card count of a deck as its public page shows it, shared by the page
 * header, the deck's link preview and its Discord embed so they never
 * disagree (I-46 requirement 2.3).
 *
 * Deck-building context, pure. The public view carries each row's `zone`
 * (see `PUBLIC_DECK_CARD_SELECT`), so the count is the editor's own
 * (`countStoredCardCopies`): the main deck plus the command zone, as the
 * share page counts it. The sideboard and the maybeboard stay out.
 *
 * @module deck/public-deck-card-count
 */
import {
  countStoredCardCopies,
  type StoredCardCopies,
} from "./stored-card-count";

/** A card row of a public deck: its zone, command-zone flags and copies. */
export type PublicDeckCopies = StoredCardCopies;

/**
 * Counts the cards of a public deck against the deck's size rule: every copy
 * in the main zone plus the commander and the partner (CR 903.5a,
 * CR 702.124a), through the editor's rule.
 *
 * @param cards - the deck's rows as the public view serves them
 * @returns the count the editor shows for the deck; 0 for an empty deck
 */
export function publicDeckCardCount(
  cards: readonly PublicDeckCopies[]
): number {
  return countStoredCardCopies(cards);
}
