/**
 * What a player changed in their copy of a precon (I-17 requirements 2.1 to
 * 2.3): I-07's comparison of the sealed list with the deck they play. Not a
 * second comparison: it only chooses the rows.
 *
 * @module precon/sealed-diff
 */
import {
  compareDeckCards,
  playedDeckRows,
  type ComparableDeckCard,
  type ComparableDeckProfileCard,
  type DeckCardComparison,
} from "@/lib/deck/comparison";

/**
 * @param sealed - the whole sealed list, the commander included
 * @param copy - every row of the player's deck, in any zone. A card moved to
 *   the sideboard or to Considering is no longer in the deck they play, so it
 *   reads as taken out
 * @returns the comparison, the sealed list on the left. Cards are matched by
 *   name, so another printing is no change
 */
export function changesFromSealed(
  sealed: readonly ComparableDeckCard[],
  copy: readonly ComparableDeckProfileCard[]
): DeckCardComparison {
  return compareDeckCards(sealed, playedDeckRows(copy));
}

/** @returns whether the copy holds the sealed list, card for card */
export function isSealedList({
  onlyLeft,
  onlyRight,
  quantityChanges,
}: DeckCardComparison): boolean {
  return (
    onlyLeft.length === 0 &&
    onlyRight.length === 0 &&
    quantityChanges.length === 0
  );
}
