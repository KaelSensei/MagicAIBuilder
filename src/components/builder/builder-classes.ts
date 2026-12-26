/**
 * Class lists the builder's bars and panels share.
 *
 * Deck building (ui). Kept in one place so the page, and the buttons it places
 * from other folders, cannot drift apart.
 *
 * @module builder/builder-classes
 */

/**
 * A button of the deck's title bar. Nine of them sit in one row, so none has an
 * outline: the label is the button, and a fill answers the pointer. On a coarse
 * pointer each is at least 44 px square, as a primary builder action (I-117
 * requirement 3.2).
 */
export const TITLE_ACTION_CLASS =
  "flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[var(--radius-control)] px-2 py-1.5 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 text-[0.8125rem] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]";

/**
 * The right-hand column: its panels, each a framed card elsewhere, lie flat
 * here and a hairline separates them.
 */
export const FLAT_PANELS_CLASS =
  "[&>*]:shrink-0 [&>*]:rounded-none [&>*]:border-x-0 [&>*]:border-t-0 [&>*]:border-b [&>*]:border-[var(--line)] [&>*]:bg-transparent";

/**
 * Places a panel below `lg`: it takes the room left above the bar under the
 * panels, so the end of its content stops there.
 */
export const MOBILE_PANEL_CLASS = "max-lg:min-h-0 max-lg:flex-1";

/**
 * How the search panel scrolls. On a phone its controls took all but 140 px of
 * the panel, less than one card, so there the whole panel scrolls and the
 * results get its full height. From `md` up the results scroll under controls
 * that stay.
 */
export const SEARCH_PANEL_SCROLL_CLASS =
  "overflow-hidden max-md:overflow-y-auto";

/** The results in that panel. */
export const SEARCH_RESULTS_SCROLL_CLASS = "md:flex-1 md:overflow-y-auto";
