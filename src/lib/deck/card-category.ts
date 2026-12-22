/**
 * Reading a stored card category.
 *
 * Deck-building context, pure. `DeckCard.category` is a plain string in
 * Postgres and in a snapshot's JSON, so a value the app no longer knows can
 * come back from either.
 *
 * @module deck/card-category
 */
import { CARD_CATEGORIES, type CardCategory } from "./types";

/**
 * @param stored - the category as stored
 * @returns the category, or `other` for one the app does not know, as a card
 *   write that names none stores it
 */
export function cardCategoryOf(stored: string): CardCategory {
  return CARD_CATEGORIES.find((category) => category === stored) ?? "other";
}
