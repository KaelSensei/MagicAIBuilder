/**
 * Whether a deck holds any card at all, in any zone.
 *
 * Deck building. The builder offers its start panel while the answer is no
 * (I-39 functional requirement 3.2). `countDeckCards` does not answer this: it
 * counts the main deck and the command zone only, so a deck with nothing but a
 * sideboard would read as empty.
 *
 * @module deck/empty-deck
 */
import type { Deck } from "./types";

/** The parts of a deck that can hold a card. */
type DeckZones = Pick<
  Deck,
  "commander" | "partner" | "companion" | "cards" | "maybeboard"
>;

/**
 * @param deck - A fully loaded deck; a listing stub carries no cards and would
 *   read as empty
 * @returns True as soon as one zone, the command zone and the companion
 *   included, holds a card
 */
export function deckHoldsACard(deck: DeckZones): boolean {
  return (
    deck.commander !== null ||
    deck.partner !== null ||
    deck.companion !== null ||
    deck.cards.length > 0 ||
    deck.maybeboard.length > 0
  );
}
