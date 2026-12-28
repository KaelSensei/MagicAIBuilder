/** Which cards of an answer have their printing and price asked for (I-02 slice 4, I-57 slice 7). */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import type { SuggestionEvidence } from "./suggestion-evidence";
import { cardsToPrice } from "./suggestion-pricing";
import type { CardSuggestion } from "./suggestion-types";

const evidenceOf = (
  name: string,
  overrides: Partial<SuggestionEvidence> = {}
): SuggestionEvidence => ({
  role: "draw",
  synergy: "",
  manaValue: 1,
  curve: null,
  colorIdentity: ["U"],
  colorCompatible: true,
  formatLegality: { format: "commander", legal: true },
  priceUsd: 2,
  verified: true,
  card: { id: name.toLowerCase(), name },
  ...overrides,
});
const OFF_COLOUR = { colorIdentity: ["R"], colorCompatible: false };

const suggest = (
  name: string,
  evidence: SuggestionEvidence | undefined = evidenceOf(name),
  alternatives?: CardSuggestion["alternatives"]
): CardSuggestion => ({
  name,
  reason: "",
  category: "draw",
  priority: "high",
  evidence,
  alternatives,
});
const alternative = (name: string, evidence = evidenceOf(name)) => ({
  name,
  reason: "",
  dimension: "budget" as const,
  evidence,
});

describe("the cards whose price is asked for", () => {
  it("are each found card once, alternatives included, in the answer's order", () => {
    expect(
      cardsToPrice(
        [
          suggest("Opt", undefined, [alternative("Ponder")]),
          suggest("Ponder"),
          { ...suggest("Nothing Known"), evidence: undefined },
        ],
        null
      )
    ).toEqual([
      { id: "opt", name: "Opt", price: 2 },
      { id: "ponder", name: "Ponder", price: 2 },
    ]);
  });

  it("leave out a refused card, but not the alternatives that fit", () => {
    expect(
      cardsToPrice(
        [
          suggest("Shock", evidenceOf("Shock", OFF_COLOUR), [
            alternative("Opt"),
            alternative("Bolt", evidenceOf("Bolt", OFF_COLOUR)),
          ]),
        ],
        null
      ).map(({ name }) => name)
    ).toEqual(["Opt"]);
  });

  it("leave out a card the deck already holds", () => {
    const deck = aDeck({
      commander: aDeckCard({ name: "Talrand", colorIdentity: ["U"] }),
      cards: [aDeckCard({ id: "opt", name: "Opt" })],
    });

    expect(cardsToPrice([suggest("Opt")], deck)).toEqual([]);
  });
});
