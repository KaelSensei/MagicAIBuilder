/**
 * The values the in-deck filter offers (I-37 requirement 10.1): those the open
 * deck holds, in the order the editor shows them elsewhere.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { deckFilterOptions } from "./deck-filter-options";
import { NO_DECK_FILTER } from "./deck-view-filter";

const CARDS = [
  aDeckCard({ typeLine: "Artifact", category: "ramp", cmc: 1 }),
  aDeckCard({
    typeLine: "Basic Land — Forest",
    category: "land",
    colorIdentity: ["G"],
  }),
  aDeckCard({
    typeLine: "Creature — Elf",
    category: "creature",
    manaCost: "{7}{G}{W}",
    cmc: 9,
  }),
  aDeckCard({
    typeLine: "Creature — Elf",
    category: "creature",
    manaCost: "{G}",
    cmc: 1,
  }),
];

describe("the values the deck filter offers", () => {
  it("offers the values the deck holds, each once and in order", () => {
    expect(deckFilterOptions(CARDS, NO_DECK_FILTER)).toEqual({
      category: ["creature", "land", "ramp"],
      type: ["creature", "land", "artifact"],
      manaValue: [1, 7],
      colour: ["W", "G", "C"],
    });
  });

  it("still offers the picked value once its last card has left the deck", () => {
    const picked = {
      ...NO_DECK_FILTER,
      category: "draw",
      type: "instant",
      manaValue: 3,
      colour: "U",
    } as const;

    const options = deckFilterOptions(CARDS, picked);

    expect(options.category).toEqual(["creature", "land", "ramp", "draw"]);
    expect(options.type).toContain("instant");
    expect(options.manaValue).toEqual([1, 3, 7]);
    expect(options.colour).toEqual(["W", "U", "G", "C"]);
  });
});
