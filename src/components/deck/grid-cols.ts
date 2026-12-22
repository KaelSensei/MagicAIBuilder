import { cn } from "@/components/ui/utils";

/** Four cards a row, three on a phone: the most a screen below `lg` shows. */
const NARROW_COLS = "grid-cols-3 sm:grid-cols-4";

/**
 * Tailwind column classes for the deck grid, keyed by the column counts the
 * grid selector offers.
 *
 * The selector is hidden below `lg`, where the editor shows one panel at a
 * time, so a dense choice made on a wide screen is capped there: six cards a
 * row on a 390 px phone left each card 55 px wide and cut its category label.
 *
 * Tailwind scans source text, so these have to be written out: a computed
 * `grid-cols-${n}` would not survive the build.
 */
const GRID_COLS_MAP: Readonly<Record<number, string>> = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: NARROW_COLS,
  6: `${NARROW_COLS} lg:grid-cols-6`,
  8: `${NARROW_COLS} lg:grid-cols-8`,
};

/**
 * Grid classes for a deck card grid.
 *
 * @param cols - column count from the store; anything unmapped falls back to 4
 */
export function gridColsClass(cols: number): string {
  return cn("grid gap-1 p-1", GRID_COLS_MAP[cols] ?? NARROW_COLS);
}
