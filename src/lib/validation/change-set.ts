/**
 * The request bodies of a deck's reviewed change sets (I-58 slice 16), and of the question that
 * proposes a swap (I-76 slice 10).
 *
 * Deck building. Strict: a body with any other field, such as a price or card data, is refused.
 *
 * @module validation/change-set
 */
import { z } from "zod";
import {
  BASIC_LAND_FOR,
  COLORLESS_BASIC_LAND,
} from "@/lib/deck/basic-land-names";
import { deckCardRowIdSchema, deckVersionSchema } from "@/lib/validation/card";
import { scryfallIdSchema } from "@/lib/validation/scryfall-id";

/** CR 903.5a: a Commander deck holds 100 cards, so a completion never adds more. */
export const MAX_COMPLETION_CARDS = 100;

const basicLandSchema = z.strictObject({
  name: z.enum([
    BASIC_LAND_FOR.W,
    BASIC_LAND_FOR.U,
    BASIC_LAND_FOR.B,
    BASIC_LAND_FOR.R,
    BASIC_LAND_FOR.G,
    COLORLESS_BASIC_LAND,
  ]),
  count: z.number().int().min(1).max(MAX_COMPLETION_CARDS),
});

const areUnique = (values: readonly string[]) =>
  new Set(values).size === values.length;

/** What every change set names, whatever proposed it. */
const reviewShape = {
  /** The version the player reviewed; required, unlike on a single card write. */
  expectedVersion: deckVersionSchema,
  /** Named by the page, in the player's language. */
  snapshotName: z.string().trim().min(1).max(500),
  ruleVersion: z.number().int().min(1).max(1_000_000),
};

/** What the player kept of a completion proposal. */
const applyCompletionSchema = z
  .strictObject({
    kind: z.literal("completion"),
    ...reviewShape,
    cards: z
      .array(scryfallIdSchema)
      .max(MAX_COMPLETION_CARDS)
      .refine(areUnique, "Each card once"),
    basics: z
      .array(basicLandSchema)
      .refine(
        (basics) => areUnique(basics.map(({ name }) => name)),
        "Each basic land once"
      ),
  })
  .refine(
    ({ cards, basics }) => cards.length + basics.length > 0,
    "Nothing to add"
  );

/** One card of the main deck, and the owned printing that takes its place. */
const applySubstituteSchema = z.strictObject({
  kind: z.literal("substitute"),
  ...reviewShape,
  cardId: deckCardRowIdSchema,
  scryfallId: scryfallIdSchema,
});

/** Body of POST /api/decks/[id]/change-sets. I-58's mana base will be another `kind`. */
export const applyChangeSetSchema = z.discriminatedUnion("kind", [
  applyCompletionSchema,
  applySubstituteSchema,
]);

/** Body of POST /api/decks/[id]/completion/substitute: the deck row to replace. */
export const substituteQuestionSchema = z.strictObject({
  cardId: deckCardRowIdSchema,
});

/** Body of POST /api/decks/[id]/change-sets/[changeSetId]/revert. */
export const revertChangeSetSchema = z.strictObject({
  /** The version the player last saw, from the apply's answer or from the preview of a 409. */
  expectedVersion: deckVersionSchema,
});
