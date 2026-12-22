// @vitest-environment node
/**
 * When a deck counts as empty, which is when the builder offers its start
 * panel (I-39 functional requirement 3.2: "disappears once the deck holds a
 * card").
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { deckHoldsACard } from "./empty-deck";

const CARD = aDeckCard({ name: "Sol Ring" });

describe("deckHoldsACard", () => {
  it("is false for a deck as the app creates it", () => {
    expect(deckHoldsACard(aDeck())).toBe(false);
  });

  it.each([
    ["a commander", { commander: CARD }],
    ["a partner", { partner: CARD }],
    ["a companion", { companion: CARD }],
    ["a card in the main deck", { cards: [CARD] }],
    [
      "a card in the sideboard",
      { cards: [aDeckCard({ name: "Sol Ring", zone: "sideboard" })] },
    ],
    ["a card only on the considering list", { maybeboard: [CARD] }],
  ])("is true for a deck with only %s", (_what, held) => {
    expect(deckHoldsACard(aDeck(held))).toBe(true);
  });
});
