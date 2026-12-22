/**
 * Test data builder for the server's legality verdict (`GET /api/decks/[id]/legality`), shared by
 * every test that opens a saved deck in the builder.
 *
 * Deck-building context. It moves to that context's `testing/` folder with the context's move
 * series; until then it lives in the shared kit.
 *
 * @module test/builders/legality
 */
import type {
  CheckedDeckLegality,
  LegalityViolation,
} from "@/lib/deck/legality";

/**
 * The verdict on a Commander deck, read from card data the server fetched on 22 December 2026 at
 * 01:30 UTC: legal, but for the violations given. `cards` stays empty, as no screen reads it.
 *
 * @param violations - what makes the deck illegal
 * @returns a new verdict each call
 */
export function aLegalityVerdict(
  ...violations: readonly LegalityViolation[]
): CheckedDeckLegality {
  return {
    kind: "checked",
    format: "commander",
    legal: violations.length === 0,
    cards: [],
    violations,
    source: {
      provider: "scryfall",
      legalityKey: "commander",
      fetchedAt: "2026-12-22T01:30:00.000Z",
    },
  };
}
