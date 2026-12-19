/**
 * The text a player copies from one section of the deck comparison
 * (I-08, US-08-14-02).
 *
 * @module deck/comparison-text
 */
import type { SharedDeckComparisonCard } from "./comparison";

/** A row of a comparison section, as far as its text goes. */
export interface ComparisonTextRow {
  readonly name: string;
  readonly quantity: number;
}

/**
 * Writes a section's rows as a plain decklist, which every deck builder's
 * paste box reads: one "quantity name" line per row, in the order given.
 *
 * Nothing else goes in: the story forbids a price, a note or a URL that the
 * comparison does not show.
 *
 * @param rows The rows on screen in that section.
 * @returns The lines joined by a newline, without a trailing one; an empty
 *   string for no row.
 */
export function comparisonSectionText(
  rows: readonly ComparisonTextRow[]
): string {
  return rows.map((row) => `${row.quantity} ${row.name}`).join("\n");
}

/**
 * The copies two decks have in common, card by card: a deck with nine Islands
 * and a deck with four share four. What one deck holds on top of that is the
 * "Quantity changes" section's to tell.
 *
 * @param shared The cards both decks hold, with each deck's quantity.
 * @returns One row per shared card, in the order given.
 */
export function copiesInBothDecks(
  shared: readonly SharedDeckComparisonCard[]
): readonly ComparisonTextRow[] {
  return shared.map(({ name, leftQuantity, rightQuantity }) => ({
    name,
    quantity: Math.min(leftQuantity, rightQuantity),
  }));
}
