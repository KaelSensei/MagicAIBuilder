/**
 * Zod fields of a collection row, shared by `POST /api/collection` and
 * `PATCH /api/collection/[id]`.
 *
 * Collection context, HTTP edge. The columns behind these fields are unbounded
 * text, so a missing limit lets one account fill the database and fail every
 * other player's writes (I-05, finding M3). The limits equal those of a deck
 * card (`addCardSchema` in `./card`).
 *
 * @module validation/collection
 */
import { z } from "zod";

/** Longest card name a collection row stores, in UTF-16 code units. */
export const MAX_COLLECTION_CARD_NAME_LENGTH = 200;

/** A collection row's card name: 1 to 200 characters, kept exactly as sent. */
export const collectionCardNameSchema = z
  .string()
  .min(1)
  .max(MAX_COLLECTION_CARD_NAME_LENGTH);

/** Longest image address a collection row stores, in UTF-16 code units. */
export const MAX_COLLECTION_IMAGE_URI_LENGTH = 500;

/**
 * A collection row's image address: at most 500 characters, empty when the
 * printing has no image. Only the length is checked, not that it is a URL.
 */
export const collectionImageUriSchema = z
  .string()
  .max(MAX_COLLECTION_IMAGE_URI_LENGTH);

/**
 * Most copies one write may ask for: PostgreSQL's INTEGER maximum, the type of
 * `CollectionCard.quantity`. A larger number makes Prisma throw, which the
 * routes would answer with 500 instead of 400.
 */
export const MAX_COLLECTION_QUANTITY = 2_147_483_647;

/** A whole number of copies, 0 included; a route that adds copies raises the minimum to 1. */
export const collectionQuantitySchema = z
  .number()
  .int()
  .min(0)
  .max(MAX_COLLECTION_QUANTITY);

/** What a route answers, as a 400 detail, when two quantities do not fit in one row. */
export const COLLECTION_TOTAL_TOO_LARGE = `A collection row holds at most ${MAX_COLLECTION_QUANTITY} copies`;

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

/** What a route answers, as a 400 detail, when a new row would pass `MAX_COLLECTION_ROWS`. */
export const COLLECTION_FULL = `A collection holds at most ${MAX_COLLECTION_ROWS} rows`;
