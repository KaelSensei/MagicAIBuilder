/**
 * What `POST /api/wishlist/fill` accepts: which decks count, and the lines the player confirms.
 *
 * Collection context, validation at the border. A line names an item or a printing and the copies the
 * player saw, which the use case compares with the plan and never writes.
 *
 * @module collection/wanted/fill/fill-request-schema
 */
import { z } from "zod";
import {
  FIELDS,
  printingIdSchema,
  wantedItemIdSchema,
} from "@/lib/collection/wanted/wanted-request-schemas";
import { choiceKeyOf, MAX_FILLED_LINES, type PlanChoice } from "./plan-choice";
import type { FillRequest } from "./wanted-fill";

/** Far past any player's decks: it only bounds the request. */
const MAX_CHOSEN_DECKS = 1000;

const deckIds = z
  .array(z.string().min(1).max(100))
  .min(1)
  .max(MAX_CHOSEN_DECKS)
  .nullable();

const { quantity } = FIELDS;

const choiceSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("add"),
    scryfallId: printingIdSchema,
    quantity,
  }),
  z.strictObject({
    kind: z.literal("recount"),
    id: wantedItemIdSchema,
    quantity,
  }),
  z.strictObject({ kind: z.literal("remove"), id: wantedItemIdSchema }),
]);

/** A line sent twice is one line: the list holds a wish once. */
const eachOnce = (choices: readonly PlanChoice[]): readonly PlanChoice[] => [
  ...new Map(choices.map((choice) => [choiceKeyOf(choice), choice])).values(),
];

export const fillSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("preview"), deckIds }),
  z.strictObject({
    mode: z.literal("apply"),
    deckIds,
    chosen: z
      .array(choiceSchema)
      .min(1)
      .max(MAX_FILLED_LINES)
      .transform(eachOnce),
  }),
]) satisfies z.ZodType<FillRequest>;
