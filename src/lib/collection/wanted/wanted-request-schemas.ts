/**
 * What the wanted list's routes accept: known words, bounded numbers and one item at a time.
 *
 * Collection context, validation at the border. No field holds typed text, and a card is named by its
 * printing's id alone (I-56 requirement 1.5).
 *
 * @module collection/wanted/wanted-request-schemas
 */
import { z } from "zod";
import { scryfallIdSchema } from "@/lib/validation/scryfall-id";
import {
  MAX_WANTED_QUANTITY,
  MIN_CONDITIONS,
  PRIORITIES,
  STRICTNESSES,
  WANTED_DEFAULTS,
  WANTED_FINISHES,
  WANTED_LANGUAGES,
} from "./wanted-item";
import type { WantedCardRequest, WantedItemChange } from "./wanted-list";

/** PostgreSQL's integer, which a place is kept in. */
const INT32_MAX = 2_147_483_647;

/** The id of an item, as `cuid()` writes it. Another text names no item. */
export const wantedItemIdSchema = z.string().regex(/^[\w-]{1,64}$/);

/** The item another goes right after, null for the first place. */
const afterSchema = wantedItemIdSchema.nullable();

/** Scryfall writes its ids in lower case, and the list compares them. */
const printingIdSchema = scryfallIdSchema.toLowerCase();

const FIELDS = {
  quantity: z.number().int().min(1).max(MAX_WANTED_QUANTITY),
  strictness: z.enum(STRICTNESSES),
  finish: z.enum(WANTED_FINISHES),
  language: z.enum(WANTED_LANGUAGES),
  minCondition: z.enum(MIN_CONDITIONS),
  priority: z.enum(PRIORITIES),
  forGifts: z.boolean(),
  forTrade: z.boolean(),
} as const;

/** `POST`: a printing, and what differs from the defaults. */
export const addSchema = z
  .strictObject({
    scryfallId: printingIdSchema,
    after: afterSchema.optional(),
    ...z.object(FIELDS).partial().shape,
  })
  .transform((sent): WantedCardRequest => ({ ...WANTED_DEFAULTS, ...sent }));

/** `PATCH`: what changed, and only that, so that two tabs do not undo each other. */
export const changeSchema = z
  .strictObject({
    scryfallId: printingIdSchema.optional(),
    ...z.object(FIELDS).partial().shape,
  })
  .refine((sent) => Object.keys(sent).length > 0, "Nothing to change")
  .transform(({ scryfallId, ...fields }): WantedItemChange => ({
    scryfallId,
    fields,
  }));

/** `PUT …/place`. */
export const placeSchema = z.strictObject({ after: afterSchema });

/** The `after` of a read, a place: the `next` of the part before. */
export const cursorSchema = z
  .string()
  .regex(/^-?\d{1,10}$/)
  .transform(Number)
  .pipe(z.number().min(-INT32_MAX).max(INT32_MAX));
