/**
 * The body `POST /api/combos` accepts, parsed once at the route (ADR 0003)
 * within the bounds the combos context sets.
 *
 * @module app/api/combos/deck-combo-request
 */
import { z } from "zod";
import {
  MAX_CARD_NAME_LENGTH,
  MAX_COMMANDERS,
  MAX_MAIN_CARDS,
  type DeckComboQuery,
} from "@/modules/combos";

const cardNameSchema = z.string().trim().min(1).max(MAX_CARD_NAME_LENGTH);

/** Validates the body of `POST /api/combos`. */
export const deckComboQuerySchema = z.object({
  commanders: z.array(cardNameSchema).max(MAX_COMMANDERS),
  main: z.array(cardNameSchema).max(MAX_MAIN_CARDS),
}) satisfies z.ZodType<DeckComboQuery>;
