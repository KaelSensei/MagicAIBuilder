/**
 * How the collection page looks at the player's rows: their order, which of
 * them it shows, and one page of them at a time.
 *
 * Collection context, pure. An arrangement is the order of the row ids at the
 * moment the player chose a view. Editing a row does not arrange the rows
 * again: with the most valuable cards first, a press on "+" would otherwise
 * send the row elsewhere, and the next press would change another card.
 *
 * @module collection/collection-view
 */
import type { ChosenSet } from "./collection-sets";
import type { CollectionCard } from "./types";

/**
 * What the rows can be ordered by. `value` is what all the copies of a row are
 * worth, `price` what one copy is.
 */
export type CollectionSortKey = "name" | "value" | "price" | "quantity";

/** An order of the rows: by what, and which way. */
export interface CollectionSort {
  readonly key: CollectionSortKey;
  readonly dir: "asc" | "desc";
}

/** The orders the page offers, as its select lists them. */
export const COLLECTION_SORTS: readonly CollectionSort[] = [
  { key: "name", dir: "asc" },
  { key: "name", dir: "desc" },
  { key: "value", dir: "desc" },
  { key: "value", dir: "asc" },
  { key: "price", dir: "desc" },
  { key: "price", dir: "asc" },
  { key: "quantity", dir: "desc" },
  { key: "quantity", dir: "asc" },
];

/** By name, until the player chooses another order. */
export const DEFAULT_COLLECTION_SORT: CollectionSort = {
  key: "name",
  dir: "asc",
};

/** The rows the page can narrow to; `unpriced` are those without a known price. */
export const COLLECTION_FILTERS = [
  "all",
  "foil",
  "nonfoil",
  "unpriced",
] as const;

/** One of {@link COLLECTION_FILTERS}. */
export type CollectionFilter = (typeof COLLECTION_FILTERS)[number];

/** What the player asked to see. */
export interface CollectionView {
  /** Part of a card's name, as typed. */
  readonly query: string;
  readonly filter: CollectionFilter;
  /** The one set to show, or `null` for every set. */
  readonly set: ChosenSet | null;
  readonly sort: CollectionSort;
}

/** The rows of a view, in its order, as they were when it was chosen. */
export interface CollectionArrangement {
  /** Every row of the collection then, shown or not. */
  readonly known: ReadonlySet<string>;
  /** The ids of the rows the view shows, in its order. */
  readonly shown: readonly string[];
}

/** One page of rows. `first` and `last` count from 1, and are 0 when there is no row. */
export interface CollectionPage {
  readonly number: number;
  readonly count: number;
  readonly first: number;
  readonly last: number;
  readonly total: number;
  readonly rows: readonly CollectionCard[];
}

/**
 * How many rows one page holds: few enough to draw at once from a collection
 * of 20,000, and a whole number of grid lines at 2, 3, 4, 6 and 8 columns.
 */
export const COLLECTION_PAGE_SIZE = 120;

/** A sort as one word, `value:desc`: the select's values and the stored preference. */
export function formatCollectionSort({ key, dir }: CollectionSort): string {
  return `${key}:${dir}`;
}

/** @returns the sort that `word` names, or `null` when the page does not offer it */
export function parseCollectionSort(word: string): CollectionSort | null {
  return (
    COLLECTION_SORTS.find((sort) => formatCollectionSort(sort) === word) ?? null
  );
}

/** @returns the filter that `word` names, or `null` when the page does not offer it */
export function parseCollectionFilter(word: string): CollectionFilter | null {
  return COLLECTION_FILTERS.find((filter) => filter === word) ?? null;
}

/** @returns what the row's copies are worth together in US dollars, or `null` when the price is unknown */
export function collectionRowValue({
  price,
  quantity,
}: Pick<CollectionCard, "price" | "quantity">): number | null {
  return price === null ? null : price * quantity;
}

/** One collator for every comparison: `localeCompare` looks its rules up at each call. */
const NAMES = new Intl.Collator();

/** By name, plain before foil for the same name. */
function compareNames(a: CollectionCard, b: CollectionCard): number {
  return NAMES.compare(a.name, b.name) || Number(a.foil) - Number(b.foil);
}

/** @returns a new list of the rows by name, plain before foil: the order of the exports */
export function rowsByName(
  rows: readonly CollectionCard[]
): readonly CollectionCard[] {
  return [...rows].sort(compareNames);
}

/** The figure a row is ordered by; `null` when it is unknown. */
function figureOf(
  row: CollectionCard,
  key: Exclude<CollectionSortKey, "name">
): number | null {
  switch (key) {
    case "value":
      return collectionRowValue(row);
    case "price":
      return row.price;
    case "quantity":
      return row.quantity;
  }
  const exhaustiveKey: never = key;
  return exhaustiveKey;
}

/** The comparison of a sort. Equal rows go by name, and unknown figures last, whichever way it runs. */
function comparisonOf({ key, dir }: CollectionSort) {
  const way = dir === "asc" ? 1 : -1;
  if (key === "name") {
    return (a: CollectionCard, b: CollectionCard) =>
      NAMES.compare(a.name, b.name) * way || Number(a.foil) - Number(b.foil);
  }
  return (a: CollectionCard, b: CollectionCard) => {
    const left = figureOf(a, key);
    const right = figureOf(b, key);
    if (left === right) return compareNames(a, b);
    if (left === null) return 1;
    if (right === null) return -1;
    return (left - right) * way;
  };
}

/** Whether a filter keeps a row. */
function passes(filter: CollectionFilter, row: CollectionCard): boolean {
  switch (filter) {
    case "all":
      return true;
    case "foil":
      return row.foil;
    case "nonfoil":
      return !row.foil;
    case "unpriced":
      return row.price === null;
  }
  const exhaustiveFilter: never = filter;
  return exhaustiveFilter;
}

/** Picks and orders the rows of a view. */
export function arrangeCollection(
  rows: readonly CollectionCard[],
  { query, filter, set, sort }: CollectionView
): CollectionArrangement {
  const words = query.trim().toLowerCase();
  const shown = rows
    .filter(
      (row) =>
        passes(filter, row) &&
        (set === null || set.printings.has(row.scryfallId)) &&
        row.name.toLowerCase().includes(words)
    )
    .sort(comparisonOf(sort));
  return {
    known: new Set(rows.map((row) => row.id)),
    shown: shown.map((row) => row.id),
  };
}

/** @returns false when a row was added since the arrangement was made, so it has no place in it */
export function knowsEveryRow(
  { known }: CollectionArrangement,
  rows: readonly CollectionCard[]
): boolean {
  return rows.every((row) => known.has(row.id));
}

/** @returns the arrangement's rows as they are now, without those removed since */
export function arrangedRows(
  { shown }: CollectionArrangement,
  rows: readonly CollectionCard[]
): readonly CollectionCard[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return shown.flatMap((id) => byId.get(id) ?? []);
}

/**
 * Cuts one page out of the rows.
 *
 * @param rows - every row of the view, in order
 * @param wanted - the page's number, from 1; the nearest page answers a number out of range
 */
export function collectionPage(
  rows: readonly CollectionCard[],
  wanted: number
): CollectionPage {
  const count = Math.max(1, Math.ceil(rows.length / COLLECTION_PAGE_SIZE));
  const number = Math.min(Math.max(1, wanted), count);
  const start = (number - 1) * COLLECTION_PAGE_SIZE;
  const page = rows.slice(start, start + COLLECTION_PAGE_SIZE);
  return {
    number,
    count,
    first: page.length === 0 ? 0 : start + 1,
    last: start + page.length,
    total: rows.length,
    rows: page,
  };
}
