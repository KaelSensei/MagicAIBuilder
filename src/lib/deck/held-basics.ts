/**
 * The rows a deck already holds of the basic lands a completion gives it (I-76 slice 9), so that
 * adding them raises a row's copies instead of putting a second row of the same basic beside it.
 *
 * Deck building, pure. Not responsible for how many basics are given (`basic-land-split.ts`).
 *
 * @module deck/held-basics
 */
import type { BasicLandName } from "./basic-land-names";
import type { BasicLandCount } from "./basic-land-split";
import type { DeckCard } from "./types";

/** A main-deck row of a basic land, as the deck's bulk edit names it. */
export interface HeldBasicRow {
  /** The row's id in the deck, not its printing. */
  readonly cardId: string;
  readonly name: BasicLandName;
  readonly quantity: number;
}

/**
 * @param cards - the deck's rows outside the command zone, every zone
 * @param basics - the basics given, zeros included
 * @returns the first main-deck row of each basic given at least once; a basic the main deck does
 *   not hold has none
 */
export function heldBasicRows(
  cards: readonly Pick<DeckCard, "id" | "name" | "quantity" | "zone">[],
  basics: readonly BasicLandCount[]
): readonly HeldBasicRow[] {
  return basics.flatMap(({ name, count }) => {
    const row = cards.find(
      (card) => card.zone === "main" && card.name === name
    );
    return count === 0 || row === undefined
      ? []
      : [{ cardId: row.id, name, quantity: row.quantity }];
  });
}
