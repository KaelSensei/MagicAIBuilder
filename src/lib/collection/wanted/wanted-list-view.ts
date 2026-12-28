/**
 * The wanted list as the page shows it, and what each press does to it before the page is read again.
 *
 * Collection context, pure. A removed card leaves a line where it stood, from which it is put back;
 * a second removal takes the first line away. Every function gives a new view and leaves its own.
 *
 * @module collection/wanted/wanted-list-view
 */
import type { WantedChanged } from "./wanted-list-requests";
import type { WantedRow, WantedRows } from "./wanted-list";

/** One line of the page. */
export interface WantedEntry {
  readonly row: WantedRow;
  readonly isRemoved: boolean;
}

/** What the page shows. */
export interface WantedListView {
  readonly entries: readonly WantedEntry[];
  /** The items of the whole list, those not shown yet included. */
  readonly total: number;
  /** Where the rest starts; null when all of it is shown. */
  readonly next: number | null;
}

export type Direction = "up" | "down";

/** A move made on the page. */
export interface WantedMove {
  readonly view: WantedListView;
  /** The item it now follows, null for the first place. */
  readonly after: string | null;
  /** Its place among the items, from 1. */
  readonly place: number;
}

const entryOf = (row: WantedRow): WantedEntry => ({ row, isRemoved: false });
const itemsOf = (entries: readonly WantedEntry[]) =>
  entries.filter(({ isRemoved }) => !isRemoved);
const idOf = ({ row }: WantedEntry) => row.item.id;

/**
 * Adds a part of the list below what is shown. Moves and additions only push places down, so what
 * was not shown is never skipped; an item shown already may come again, and is shown once.
 */
export function withPart(
  view: WantedListView | null,
  { rows, total, next }: WantedRows
): WantedListView {
  const shown = view?.entries ?? [];
  const ids = new Set(shown.map(idOf));
  const added = rows.map(entryOf).filter((entry) => !ids.has(idOf(entry)));
  return { entries: [...shown, ...added], total, next };
}

/** Puts a card just added first. */
export const withAdded = (
  view: WantedListView,
  row: WantedRow
): WantedListView => ({
  ...view,
  entries: [entryOf(row), ...view.entries],
  total: view.total + 1,
});

/** Shows what a change came to. The facts stay unless the printing changed. */
export const withChanged = (
  view: WantedListView,
  { item, facts }: Pick<WantedChanged, "item" | "facts">
): WantedListView => ({
  ...view,
  entries: view.entries.map((entry) =>
    idOf(entry) === item.id
      ? { ...entry, row: { item, facts: facts ?? entry.row.facts } }
      : entry
  ),
});

/** Leaves the line of a removal where the card stood, and takes away the one before. */
export const withRemoved = (
  view: WantedListView,
  id: string
): WantedListView => ({
  ...view,
  entries: itemsOf(view.entries).map((entry) =>
    idOf(entry) === id ? { ...entry, isRemoved: true } : entry
  ),
  total: view.total - 1,
});

/** Shows a card put back in place of the line of its removal. */
export const withRestored = (
  view: WantedListView,
  row: WantedRow
): WantedListView => ({
  ...view,
  entries: view.entries.map((entry) =>
    entry.isRemoved ? entryOf(row) : entry
  ),
  total: view.total + 1,
});

/** Takes the line of a removal away: its wish is on the list again under another line. */
export const withoutRemoved = (view: WantedListView): WantedListView => ({
  ...view,
  entries: itemsOf(view.entries),
});

/** @returns the card last removed and the item before it, for putting it back; null without one */
export function lastRemoved(
  view: WantedListView
): { readonly row: WantedRow; readonly after: string | null } | null {
  const at = view.entries.findIndex(({ isRemoved }) => isRemoved);
  const entry = view.entries[at];
  if (!entry) return null;
  const before = view.entries[at - 1];
  return { row: entry.row, after: before ? idOf(before) : null };
}

/** @returns the move of an item past its neighbour, null for one that has none on that side */
export function moved(
  view: WantedListView,
  id: string,
  direction: Direction
): WantedMove | null {
  const items = itemsOf(view.entries);
  const from = items.findIndex((entry) => idOf(entry) === id);
  const to = direction === "up" ? from - 1 : from + 1;
  const [item, neighbour] = [items[from], items[to]];
  if (!item || !neighbour) return null;

  const before = direction === "up" ? items[to - 1] : neighbour;
  const swap = new Map([
    [item, neighbour],
    [neighbour, item],
  ]);
  return {
    view: {
      ...view,
      entries: view.entries.map((entry) => swap.get(entry) ?? entry),
    },
    after: before ? idOf(before) : null,
    place: to + 1,
  };
}
