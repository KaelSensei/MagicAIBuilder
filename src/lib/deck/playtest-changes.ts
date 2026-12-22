/**
 * What changed in a deck since the list it was last goldfished with (I-82):
 * the cards added, the cards cut and the quantities changed, and no verdict on
 * whether the change was good.
 *
 * Deck-building context, pure. Both lists hold the deck you play
 * (`playedDeckCards`): the command zone and the main deck. Cards are matched
 * by name (`compareDeckCards`), so another printing is not a change.
 *
 * @module deck/playtest-changes
 */
import {
  compareDeckCards,
  type DeckComparisonCard,
  type SharedDeckComparisonCard,
} from "./comparison";
import { playedDeckCards } from "./played-deck-cards";
import type { PlayedSnapshotCard } from "./snapshot-played-cards";
import type { Deck } from "./types";

/** The changes, each list sorted by card name. */
export interface ChangesSincePlaytest {
  /** In the deck now, not in the list played. */
  readonly added: readonly DeckComparisonCard[];
  /** In the list played, not in the deck now. */
  readonly cut: readonly DeckComparisonCard[];
  /** In both; `leftQuantity` copies then, `rightQuantity` now. */
  readonly quantityChanged: readonly SharedDeckComparisonCard[];
}

/**
 * Compares the deck with the list last played.
 *
 * @param played - The played cards of the playtest's snapshot.
 * @param deck - The deck as the builder holds it now.
 * @returns The cards added, cut and changed in quantity; three empty lists
 *   when the deck still plays the same cards.
 */
export function changesSincePlaytest(
  played: readonly PlayedSnapshotCard[],
  deck: Pick<Deck, "commander" | "partner" | "cards">
): ChangesSincePlaytest {
  const { onlyLeft, onlyRight, quantityChanges } = compareDeckCards(
    played,
    playedDeckCards(deck)
  );
  return { added: onlyRight, cut: onlyLeft, quantityChanged: quantityChanges };
}
