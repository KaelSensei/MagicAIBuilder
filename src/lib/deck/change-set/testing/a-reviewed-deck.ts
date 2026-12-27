/**
 * Test builder of a stored deck as the change set port reads it.
 *
 * @module deck/change-set/testing/a-reviewed-deck
 */
import type { ReviewedDeck } from "@/lib/deck/change-set/change-set-store";
import type { SeedRow } from "./change-set-store-contract";

const CREATED_AT = new Date("2026-12-01T10:00:00Z");

/**
 * @param cards - its rows; each one's id is `row-` and its name
 * @param overrides - other columns of the deck
 */
export function aReviewedDeck(
  cards: readonly SeedRow[],
  overrides: Partial<ReviewedDeck> = {}
): ReviewedDeck {
  const id = overrides.id ?? "deck-1";
  return {
    id,
    name: "Talrand",
    format: "commander",
    targetBracket: 3,
    manualBracket: null,
    pairingType: "none",
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    version: 7,
    cards: cards.map((card) => ({
      ...card,
      id: `row-${card.name}`,
      deckId: id,
    })),
    ...overrides,
  };
}
