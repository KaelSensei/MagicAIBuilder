/**
 * The classes the opening simulation's fields and tables share, so that a run of one deck and a
 * comparison read as one panel.
 *
 * Deck analysis (ui).
 *
 * @module components/deck/opening-simulation-styles
 */

/** A field: 44 px high for a finger (I-117 requirement 6.1). */
export const SIMULATION_FIELD_CLASS =
  "rounded border border-[var(--border)] bg-[var(--background)] px-2 py-1 text-xs text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11";

/** A table's caption. */
export const CAPTION_CLASS =
  "mb-1 text-left font-medium text-[var(--text-primary)]";

/** A row's header, or the header of the column that holds them. */
export const QUIET_CELL =
  "py-1 pr-2 text-left align-top font-normal text-[var(--text-secondary)]";

/** The figure a row is read for. */
export const FIGURE_CELL =
  "py-1 pl-2 text-right align-top font-medium text-[var(--text-primary)]";

/** A figure's range, or the header of a column of figures. */
export const RANGE_CELL =
  "py-1 pl-2 text-right align-top font-normal text-[var(--text-secondary)]";
