/**
 * The deck card of the public read API, as its OpenAPI document describes it.
 *
 * Kept beside `openapi.ts`, which places it among the other schemas. The route
 * that answers it is `GET /api/v1/decks/{id}`; a field added there is added here
 * and in the page of API changes (I-95).
 *
 * @module api/openapi-deck-card
 */
import { VALID_ZONES } from "@/lib/validation/card";

/** One card row of a deck; a price Scryfall did not give is null, never zero. */
export const DECK_CARD_SCHEMA = {
  type: "object",
  required: ["scryfallId", "name", "quantity"],
  properties: {
    scryfallId: { type: "string" },
    name: {
      type: "string",
      description:
        "Always the English name. Card names are stored, searched and exported in English; a translated name would denormalise a translation into every deck holding the card.",
    },
    manaCost: { type: "string" },
    cmc: { type: "number" },
    typeLine: { type: "string" },
    colorIdentity: { type: "array", items: { type: "string" } },
    category: { type: "string" },
    quantity: { type: "integer", minimum: 1 },
    isCommander: { type: "boolean" },
    isPartner: { type: "boolean" },
    zone: { type: "string", enum: [...VALID_ZONES] },
    price: {
      type: ["number", "null"],
      description:
        "Scryfall's non-foil price in US dollars, as it was when the card took this printing. Null when Scryfall had none.",
    },
    priceEur: {
      type: ["number", "null"],
      description:
        "Scryfall's own non-foil price in euros for the same printing, never converted from the dollars. Null when Scryfall had none, and for a card that took its printing before the site saved euros.",
    },
  },
};
