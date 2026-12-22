/**
 * The measures of the page that shows a deck someone else built, shared by the
 * loaded page and its loading state, so nothing moves between the two.
 *
 * Deck building (ui). A plain module: the loading state takes the measures
 * without the list, the filter and the card images that come with the page.
 *
 * @module deck/deck-showcase-layout
 */

/** The page's column, under its top bar. */
export const DECK_PAGE_CLASS =
  "mx-auto w-full max-w-7xl flex-1 px-4 py-8 md:px-6 md:py-10";

/**
 * The commander on the left, the title and the list on the right. The list's
 * row takes all the height the left column needs, so the title's row never
 * stretches and the list stays where it is.
 */
export const SHOWCASE_GRID_CLASS =
  "grid gap-x-12 gap-y-8 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr]";

/** The left column: the cards, then what a reader may do with the deck. */
export const SHOWCASE_ASIDE_CLASS =
  "lg:col-start-1 lg:row-span-2 lg:row-start-1";

/** The cards of the command zone: beside the actions on a phone, above them from `lg`. */
export const SHOWCASE_CARDS_CLASS =
  "flex w-36 shrink-0 flex-col gap-3 lg:w-full";

/** The list's filter row, on a hairline. */
export const LIST_FILTER_CLASS =
  "mb-6 flex items-center gap-4 border-b border-[var(--line)]";

/** The columns of text the categories flow into. */
export const LIST_COLUMNS_CLASS = "gap-x-9 sm:columns-2 xl:columns-3";
