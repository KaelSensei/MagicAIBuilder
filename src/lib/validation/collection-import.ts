/**
 * The Zod schema of `POST /api/collection/import`: the tuples of
 * `ImportRequestBody` (`collection/import/import-changes`), read into the
 * changes the use case applies.
 *
 * Collection context, HTTP edge. Each field has the limits of the same field of
 * `POST /api/collection` (`./collection`).
 *
 * @module validation/collection-import
 */
import { z } from "zod";
import type { ImportChanges } from "@/lib/collection/import/import-changes";
import { MAX_IMPORT_ROWS } from "@/lib/collection/import/import-file";
import { ownedKey } from "@/lib/collection/import/import-plan";
import { CARD_CONDITIONS } from "@/lib/collection/types";
import {
  collectionCardNameSchema,
  collectionImageUriSchema,
  collectionQuantitySchema,
} from "./collection";
import { scryfallIdSchema } from "./scryfall-id";

/** Lower-cased, so that one printing cannot come under two keys. */
const printingIdSchema = scryfallIdSchema.transform((id) => id.toLowerCase());
const countSchema = collectionQuantitySchema.min(1);

const newCardSchema = z
  .tuple([
    printingIdSchema,
    z.boolean(),
    countSchema,
    z.enum(CARD_CONDITIONS).nullable(),
    collectionCardNameSchema,
    z.number().nonnegative().nullable(),
    collectionImageUriSchema,
  ])
  .transform(
    ([scryfallId, foil, quantity, condition, name, price, imageUri]) => ({
      scryfallId,
      foil,
      quantity,
      condition,
      name,
      price,
      imageUri,
    })
  );

const countChangeSchema = z
  .tuple([printingIdSchema, z.boolean(), collectionQuantitySchema, countSchema])
  .transform(([scryfallId, foil, from, to]) => ({ scryfallId, foil, from, to }));

/** Between 1 and {@link MAX_IMPORT_ROWS} changes, each printing and finish named once. */
export const importChangesSchema = z
  .object({
    create: z.array(newCardSchema).max(MAX_IMPORT_ROWS),
    update: z.array(countChangeSchema).max(MAX_IMPORT_ROWS),
  })
  .refine(hasAcceptedSize, `An import holds 1 to ${MAX_IMPORT_ROWS} changes`)
  .refine(namesEachCardOnce, "An import names each card once");

function hasAcceptedSize({ create, update }: ImportChanges): boolean {
  const changes = create.length + update.length;
  return changes > 0 && changes <= MAX_IMPORT_ROWS;
}

function namesEachCardOnce({ create, update }: ImportChanges): boolean {
  const keys = new Set([...create, ...update].map(ownedKey));
  return keys.size === create.length + update.length;
}
