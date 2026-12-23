/**
 * The commander a deck kept from another format, once its own format has none.
 *
 * Deck-building context, pure. A change of format keeps the card in its slot
 * (`setFormat`), so the deck can go back; but CR 903.3 gives a commander to
 * the Commander variants only, so in Standard, Pioneer, Modern, Legacy,
 * Vintage and Pauper it is one of the deck's cards. The exports and Bulk Edit
 * read the deck through here. Not responsible for the slot itself, which no
 * function here empties.
 *
 * @module deck/leftover-commander
 */
import { getFormatConfig } from "./formats";
import type { Deck, DeckCard } from "./types";

/**
 * The commander and the partner a deck holds although its format has neither.
 *
 * @param deck - the deck's format and its two commander slots
 * @returns the cards, the commander first; none in a format with a commander
 */
export function leftoverCommandersOf(
  deck: Pick<Deck, "format" | "commander" | "partner">
): readonly DeckCard[] {
  if (getFormatConfig(deck.format).hasCommander) return [];
  return [deck.commander, deck.partner].filter((card) => card !== null);
}

/**
 * The deck as its format reads it: the cards {@link leftoverCommandersOf}
 * names come first in the main deck, one copy each, and leave their slots.
 *
 * @param deck - the deck as the builder holds it; it is not changed
 * @returns `deck` itself when it holds no such card
 */
export function deckAsItsFormatReadsIt(deck: Deck): Deck {
  const leftovers = leftoverCommandersOf(deck);
  if (leftovers.length === 0) return deck;
  return {
    ...deck,
    commander: null,
    partner: null,
    cards: [
      ...leftovers.map((card): DeckCard => ({
        ...card,
        quantity: 1,
        zone: "main",
      })),
      ...deck.cards,
    ],
  };
}
