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
import {
  MAX_COLLECTION_QUANTITY,
  MAX_COLLECTION_ROWS,
} from "@/lib/collection/row-limits";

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

/** A whole number of copies, 0 included; a route that adds copies raises the minimum to 1. */
export const collectionQuantitySchema = z
  .number()
  .int()
  .min(0)
  .max(MAX_COLLECTION_QUANTITY);

/** What a route answers, as a 400 detail, when two quantities do not fit in one row. */
export const COLLECTION_TOTAL_TOO_LARGE = `A collection row holds at most ${MAX_COLLECTION_QUANTITY} copies`;

/** What a route answers, as a 400 detail, when a new row would pass `MAX_COLLECTION_ROWS`. */
export const COLLECTION_FULL = `A collection holds at most ${MAX_COLLECTION_ROWS} rows`;
