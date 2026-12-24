/**
 * The columns of the deck's table that sort it, in their order on screen (I-37
 * requirement 2.5). The heading and every line read them here, so a cell always
 * stands under its heading.
 *
 * Deck building (ui), loaded with `DeckTableView`. The spec's tags, set and finish
 * have no column: a deck card does not store them yet.
 *
 * @module deck/table-columns
 */
import type { SortField } from "@/lib/deck/sort";

/** The columns every deck has, after the name, which each line begins with. */
const COLUMNS = [
  "quantity",
  "manaCost",
  "cmc",
  "type",
  "category",
  "price",
] as const satisfies readonly SortField[];

/** A column between the name and the card's buttons. */
export type TableColumn = (typeof COLUMNS)[number] | "ownership";

const COLUMNS_WITH_OWNERSHIP: readonly TableColumn[] = [
  ...COLUMNS,
  "ownership",
];

/**
 * The columns after the name.
 *
 * @param hasOwnership - whether the lines say which cards the player owns
 */
export function tableColumns(hasOwnership: boolean): readonly TableColumn[] {
  return hasOwnership ? COLUMNS_WITH_OWNERSHIP : COLUMNS;
}

/** Whether a column holds figures, which line up at its end. */
export function isFigureColumn(column: SortField): boolean {
  return column === "cmc" || column === "price";
}
