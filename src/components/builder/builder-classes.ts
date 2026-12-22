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
 * Places the one panel shown below `lg`. On a phone it takes the room left
 * above `BuilderMobileTabBar`, so the end of its content stops there; from
 * `sm` to `lg` it fills the area and the bar lies over its bottom edge.
 */
export const MOBILE_PANEL_CLASS =
  "max-sm:min-h-0 max-sm:flex-1 sm:max-lg:absolute sm:max-lg:inset-0";
