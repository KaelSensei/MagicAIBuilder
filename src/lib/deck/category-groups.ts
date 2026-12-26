/**
 * A deck's rows by category, as every page a reader opens lists them.
 *
 * Deck building, pure: the public deck page, the share page and the embed
 * (`/embed/deck/[id]`) group the same rows the same way. Not responsible for:
 * the command zone, which each page shows apart (`commandZoneRowsOf`), or a
 * category's name in the reader's language.
 *
 * @module deck/category-groups
 */
import { CATEGORY_ORDER } from "./categories";
import { CARD_CATEGORIES, type CardCategory } from "./types";

/** What a row needs to be grouped. */
interface CategorizedRow {
  /** One of the app's category ids, or a name its author typed. */
  readonly category: string;
  readonly quantity: number;
}

/** One category with at least one card. */
export interface CategoryGroup<Row> {
  /** The category as the rows store it. */
  readonly id: string;
  /** The copies its rows hold. */
  readonly count: number;
  readonly cards: readonly Row[];
}

/**
 * The app's own category under this id.
 *
 * @param id - a category as a row stores it
 * @returns the category, or undefined for a name an author typed
 */
export function builtInCategory(id: string): CardCategory | undefined {
  return CARD_CATEGORIES.find((category) => category === id);
}

/**
 * The cards by category, each with its copies counted: the app's categories in
 * `CATEGORY_ORDER`, then the typed ones as they come. A companion has no group,
 * because `CATEGORY_ORDER` leaves it to the page.
 *
 * @param cards - rows in any order; a group keeps the order it finds
 * @returns the categories that hold a card
 */
export function groupByCategory<Row extends CategorizedRow>(
  cards: readonly Row[]
): readonly CategoryGroup<Row>[] {
  const byCategory = new Map<string, Row[]>();
  for (const card of cards) {
    const group = byCategory.get(card.category);
    if (group) group.push(card);
    else byCategory.set(card.category, [card]);
  }
  const typed = [...byCategory.keys()].filter(
    (id) => builtInCategory(id) === undefined
  );
  return [...CATEGORY_ORDER, ...typed].flatMap((id) => {
    const group = byCategory.get(id);
    if (!group) return [];
    const count = group.reduce((sum, card) => sum + card.quantity, 0);
    return [{ id, count, cards: group }];
  });
}
