/**
 * How the player looks at the collection page, its layout and its order, kept
 * in this browser from one visit to the next.
 *
 * Collection context, browser side. The words typed and the filter are not
 * kept: a page that opens on part of the collection would read as cards lost.
 *
 * @module collection/collection-view-preference
 */
import {
  formatCollectionSort,
  parseCollectionSort,
  type CollectionSort,
} from "./collection-view";

/** Card images in a grid, or rows with their figures. */
export type CollectionLayout = "grid" | "list";

const LAYOUT_KEY = "mab-collection-layout";
const SORT_KEY = "mab-collection-sort";

/** @returns the text stored under `key`, or `null` when there is none or storage is blocked */
function read(key: string): string | null {
  try {
    return globalThis.localStorage.getItem(key);
  } catch {
    // Blocked storage: the page keeps its defaults.
    return null;
  }
}

/** Stores a preference. Blocked or full storage is ignored: the choice applies until the page closes. */
function write(key: string, value: string): void {
  try {
    globalThis.localStorage.setItem(key, value);
  } catch {
    // A preference that cannot be stored must not break the page.
  }
}

/** @returns the layout this browser remembers, or `null` when it remembers none the page still has */
export function storedCollectionLayout(): CollectionLayout | null {
  const stored = read(LAYOUT_KEY);
  return stored === "grid" || stored === "list" ? stored : null;
}

/** Remembers the layout in this browser. */
export function storeCollectionLayout(layout: CollectionLayout): void {
  write(LAYOUT_KEY, layout);
}

/** @returns the order this browser remembers, or `null` when it remembers none the page still offers */
export function storedCollectionSort(): CollectionSort | null {
  return parseCollectionSort(read(SORT_KEY) ?? "");
}

/** Remembers the order in this browser. */
export function storeCollectionSort(sort: CollectionSort): void {
  write(SORT_KEY, formatCollectionSort(sort));
}
