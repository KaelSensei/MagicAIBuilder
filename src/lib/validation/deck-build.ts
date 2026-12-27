/**
 * The request bodies of the deck build routes (I-55 slice 2).
 *
 * Deck building. Strict: a body with any other field is refused.
 *
 * @module validation/deck-build
 */
import { z } from "zod";
import { SUPPORTED_LOCALES } from "@/i18n/routing";
import {
  MAX_BUILD_DESCRIPTION_LENGTH,
  MAX_BUILD_NAME_LENGTH,
  MAX_PASTED_LIST_LENGTH,
} from "@/lib/deck/builds/build-limits";
import { sanitizeDisplayName } from "@/lib/deck/display-name";
import { MAX_DECKLIST_LINES } from "@/lib/deck/import";

/** The brackets a deck itself may be given (`patchDeckSchema`). */
const bracket = z.number().int().min(1).max(5).nullable();

const name = z
  .string()
  .trim()
  .max(MAX_BUILD_NAME_LENGTH)
  .transform((typed) => sanitizeDisplayName(typed, MAX_BUILD_NAME_LENGTH))
  .refine((cleaned) => cleaned !== "", "A name is needed");

const description = z
  .string()
  .trim()
  .max(MAX_BUILD_DESCRIPTION_LENGTH)
  .transform(
    (typed) => sanitizeDisplayName(typed, MAX_BUILD_DESCRIPTION_LENGTH) || null
  )
  .nullable();

const source = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("main") }),
  z.strictObject({
    kind: z.literal("snapshot"),
    snapshotId: z.string().min(1).max(100),
  }),
  z.strictObject({
    kind: z.literal("list"),
    text: z
      .string()
      .max(MAX_PASTED_LIST_LENGTH)
      // The parser reads no further, and a card must not go unseen.
      .refine(
        (text) => text.split("\n").length <= MAX_DECKLIST_LINES,
        `At most ${MAX_DECKLIST_LINES} lines`
      ),
    locale: z.enum(SUPPORTED_LOCALES),
  }),
]);

/** Body of POST /api/decks/[id]/builds. */
export const createBuildSchema = z.strictObject({
  name,
  description: description.default(null),
  targetBracket: bracket.default(null),
  manualBracket: bracket.default(null),
  source,
  /** From `GET /api/decks/[id]/builds`: the main build the player saw. */
  mainFingerprint: z.string().regex(/^[0-9a-f]{64}$/),
});

/** Body of PATCH /api/decks/[id]/builds/[buildId]: the details to change, at least one. */
export const editBuildSchema = z
  .strictObject({
    name: name.optional(),
    description: description.optional(),
    targetBracket: bracket.optional(),
    manualBracket: bracket.optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "Nothing to change");
