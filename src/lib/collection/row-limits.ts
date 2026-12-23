/**
 * How much one player's collection holds, and one row of it.
 *
 * Collection context, domain: pure, so the browser and the routes share it. The
 * request schemas that enforce it are in `@/lib/validation/collection`.
 *
 * @module collection/row-limits
 */

/**
 * Most copies one write may ask for: PostgreSQL's INTEGER maximum, the type of
 * `CollectionCard.quantity`. A larger number makes Prisma throw, which the
 * routes would answer with 500 instead of 400.
 */
export const MAX_COLLECTION_QUANTITY = 2_147_483_647;

/**
 * The copies a row holds once more are added to it. Each number can pass
 * `collectionQuantitySchema` while their sum does not fit the column.
 *
 * @param stored - Copies the row already holds.
 * @param added - Copies to add to it.
 * @returns The total, or null when it is over `MAX_COLLECTION_QUANTITY`; the
 *   caller must then write nothing.
 */
export function totalCollectionCopies(
  stored: number,
  added: number
): number | null {
  const total = stored + added;
  return total > MAX_COLLECTION_QUANTITY ? null : total;
}

/**
 * Most rows one player's collection holds: one row per printing and finish.
 * Every printing Scryfall lists, foil and non-foil, is far fewer than twice
 * this, and real collections stay well below it; the cap only keeps one account
 * from filling the database and failing every other player's writes (I-05, M3).
 * Two concurrent adds of new printings can each pass the check, so a collection
 * can end a few rows over; the bound is on growth, not an exact count.
 */
export const MAX_COLLECTION_ROWS = 50_000;
