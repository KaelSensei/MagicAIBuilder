/**
 * The card count of a deck as its public page shows it, shared by the page
 * header and the deck's link preview so the two never disagree (I-46
 * requirement 2.3).
 *
 * Deck-building context, pure. The public view carries no `zone` (see
 * `PUBLIC_DECK_CARD_SELECT`), so this count cannot tell a maybeboard row from
 * a main-deck one; `countStoredCardCopies` is the editor's count, for rows
 * that carry their zone.
 *
 * @module deck/public-deck-card-count
 */

/** A card row of a public deck: only its copies are read. */
export interface PublicDeckCopies {
  readonly quantity: number;
}

/**
 * Counts every copy of every row the public deck shows, commanders included.
 *
 * @param cards - the deck's rows as the public view serves them
 * @returns the sum of the rows' quantities; 0 for an empty deck
 */
export function publicDeckCardCount(
  cards: readonly PublicDeckCopies[]
): number {
  return cards.reduce((sum, card) => sum + card.quantity, 0);
}
