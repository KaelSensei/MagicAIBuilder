/**
 * The request-body field for a Scryfall printing id, shared by the deck card,
 * collection, acquisition-intent and card-package routes.
 *
 * Card catalog context. A row keyed on something that is not a printing, such
 * as a deck row id, never matches a card and survives reloads, so the routes
 * refuse it at the edge. The shape itself is `SCRYFALL_ID_PATTERN`; this
 * module only gives it to Zod, once.
 *
 * @module validation/scryfall-id
 */
import { z } from "zod";
import { SCRYFALL_ID_PATTERN } from "@/lib/scryfall/scryfall-id";

/**
 * A Scryfall printing id in a request body: a UUID, kept exactly as sent.
 *
 * Fails with "Invalid Scryfall ID", the message the deck card routes have
 * always answered with. It checks the shape only, not that the printing
 * exists.
 */
export const scryfallIdSchema = z
  .string()
  .regex(SCRYFALL_ID_PATTERN, "Invalid Scryfall ID");
