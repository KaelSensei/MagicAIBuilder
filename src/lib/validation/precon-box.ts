/**
 * The Zod schema of `POST /api/collection/precon` (`PreconBoxRequest`), read
 * into the counts the use cases compare.
 *
 * Collection context, HTTP edge.
 *
 * @module validation/precon-box
 */
import { z } from "zod";
import { collectionQuantitySchema } from "./collection";
import { scryfallIdSchema } from "./scryfall-id";

/** More printings than any box holds; the request carries only the owned ones among them. */
const MAX_COUNTS = 500;

/** Longest precon id read; the catalogue's are under 40 characters. */
const MAX_PRECON_ID_LENGTH = 100;

const countsSchema = z
  .array(z.tuple([scryfallIdSchema, collectionQuantitySchema.min(1)]))
  .max(MAX_COUNTS)
  .transform((counts) => new Map(counts));

const boxFields = {
  precon: z.string().min(1).max(MAX_PRECON_ID_LENGTH),
  version: z.number().int().min(1),
  before: countsSchema,
};

/** One box to add or to take back. A card list in the body is ignored. */
export const preconBoxSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), ...boxFields }),
  z.object({ action: z.literal("take-back"), ...boxFields, now: countsSchema }),
]);
