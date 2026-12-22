/**
 * The page size of the deck listing, `GET /api/decks`: the server caps a page
 * at it, and the browser asks for pages of it.
 *
 * Deck-building context, pure. A module of its own because the listing's read
 * (`deck-listing-read.ts`) holds Prisma, which browser code cannot import.
 *
 * @module deck/deck-listing-page-size
 */

/** The most decks one listing answer carries. */
export const DECK_LISTING_MAX_PAGE_SIZE = 50;
