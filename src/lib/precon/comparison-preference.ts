/**
 * What a visitor chose to see in a precon comparison, kept on this device only
 * (I-106 requirement 2.4): the hidden rows, for every line, and the focused
 * deck of each line.
 *
 * Browser side. Blocked or full storage is ignored: the page shows everything
 * and a choice lasts until it closes.
 *
 * @module precon/comparison-preference
 */
import {
  COMPARISON_ROWS,
  type ComparisonRowKind,
} from "@/lib/deck/precon-comparison";

const HIDDEN_ROWS_KEY = "mab-precon-hidden-rows";
const focusKeyOf = (line: string): string => `mab-precon-focus:${line}`;

/** @returns the rows this device hides; a stored row the table no longer has is ignored */
export function storedHiddenRows(): ReadonlySet<ComparisonRowKind> {
  const stored = new Set(read(HIDDEN_ROWS_KEY)?.split(","));
  return new Set(COMPARISON_ROWS.filter((row) => stored.has(row)));
}

/** Remembers the hidden rows on this device. */
export function storeHiddenRows(rows: ReadonlySet<ComparisonRowKind>): void {
  write(HIDDEN_ROWS_KEY, [...rows].join());
}

/**
 * @param line - the set code of the product line
 * @returns the id of the deck this device focuses, or `null`; the deck may have left the line
 */
export function focusedDeckOf(line: string): string | null {
  return read(focusKeyOf(line));
}

/** Remembers the focused deck of a line on this device; `null` forgets it. */
export function storeFocusedDeck(line: string, deckId: string | null): void {
  write(focusKeyOf(line), deckId);
}

function read(key: string): string | null {
  try {
    return globalThis.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) globalThis.localStorage.removeItem(key);
    else globalThis.localStorage.setItem(key, value);
  } catch {
    // A preference that cannot be stored must not break the page.
  }
}
