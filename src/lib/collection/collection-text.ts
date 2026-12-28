/**
 * The text the collection page copies to the clipboard.
 *
 * Collection context, pure. Apart from `shopping-list.ts`, which the builder loads: the deck
 * export's line writer would weigh on it for nothing.
 *
 * @module collection/collection-text
 */
import { listedCardLine } from "@/lib/deck/exports/card-line";
import type { CollectionCard } from "./types";

/** What a line says of an owned row. */
export type CollectionTextRow = Pick<
  CollectionCard,
  "name" | "quantity" | "foil"
>;

/**
 * The whole collection as plain text, one row per line: `2 Island`, `1 Sol Ring *F*`.
 *
 * @returns lines `readDecklistLine` reads back, so the text can be pasted in the app or on a deck
 *   site; the printing is left out, because a row knows it by its Scryfall id only
 */
export function formatCollectionText(
  cards: readonly CollectionTextRow[]
): string {
  return cards
    .map(({ name, quantity, foil }) =>
      listedCardLine({ name, quantity, finish: foil ? "foil" : undefined })
    )
    .join("\n");
}
