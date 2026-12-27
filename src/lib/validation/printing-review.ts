/**
 * The request body that applies a printing rule to a deck (I-57 slice 9).
 *
 * Deck building. Strict: ids only. A body with an image, a price or a reason is refused, since the
 * server reads them itself.
 *
 * @module validation/printing-review
 */
import { z } from "zod";
import {
  deckCardRowIdSchema,
  deckVersionSchema,
  MAX_BULK_CARD_CHANGES,
} from "@/lib/validation/card";
import { scryfallIdSchema } from "@/lib/validation/scryfall-id";

/** Body of POST /api/decks/[id]/printings/apply: the lines the player kept checked. */
export const applyPrintingRuleSchema = z.strictObject({
  /** The version the player reviewed. */
  expectedVersion: deckVersionSchema,
  /** Named by the page, in the player's language. */
  snapshotName: z.string().trim().min(1).max(500),
  lines: z
    .array(
      z.strictObject({
        cardId: deckCardRowIdSchema,
        scryfallId: scryfallIdSchema,
      })
    )
    .min(1)
    .max(MAX_BULK_CARD_CHANGES)
    .refine(
      (lines) =>
        new Set(lines.map(({ cardId }) => cardId)).size === lines.length,
      "Each row once"
    ),
});
