/** When the deck on screen asks a new legality question, and when an answer still fits it (I-42 slice 2). */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { legalityQuestionOf } from "./legality-question";
import type { Deck } from "./types";

const SOL_RING = aDeckCard({
  id: "row-1",
  scryfallId: "sol-ring",
  name: "Sol Ring",
});
const PONDER = aDeckCard({
  id: "row-2",
  scryfallId: "ponder",
  name: "Ponder",
  zone: "sideboard",
});
const TALRAND = aDeckCard({
  id: "row-3",
  scryfallId: "talrand",
  name: "Talrand, Sky Summoner",
});
const IDEA = aDeckCard({
  id: "row-4",
  scryfallId: "mana-crypt",
  name: "Mana Crypt",
  zone: "maybeboard",
});
const BARAL = aDeckCard({
  id: "row-5",
  scryfallId: "baral",
  name: "Baral, Chief of Compliance",
});
const DECK = aDeck({ commander: TALRAND, cards: [SOL_RING, PONDER] });

const keyOf = (overrides: Partial<Deck>): string | null =>
  legalityQuestionOf({ ...DECK, ...overrides }).key;

describe("legalityQuestionOf", () => {
  it.each<[string, Partial<Deck>]>([
    ["another format", { format: "modern" }],
    ["a card less", { cards: [SOL_RING] }],
    ["another printing", { cards: [{ ...SOL_RING, scryfallId: "x" }, PONDER] }],
    ["one more copy", { cards: [{ ...SOL_RING, quantity: 2 }, PONDER] }],
    ["another commander", { commander: null }],
    ["a second commander", { partner: BARAL }],
    // A card can be banned as commander only (I-42 requirement 3.3): its slot is judged too.
    [
      "the commander moves to the deck list",
      { commander: null, cards: [SOL_RING, PONDER, TALRAND] },
    ],
    ["a companion", { companion: BARAL }],
  ])("asks again after %s", (_change, overrides) => {
    expect(keyOf(overrides)).not.toBe(keyOf({}));
  });

  it.each<[string, Partial<Deck>]>([
    ["the rows come in another order", { cards: [PONDER, SOL_RING] }],
    ["an idea joins Considering", { cards: [SOL_RING, PONDER, IDEA] }],
    [
      "a card gets a note and a category",
      { cards: [{ ...SOL_RING, notes: "Fast", category: "ramp" }, PONDER] },
    ],
    ["the deck gets a name", { name: "Talrand Spells" }],
  ])("asks nothing new when %s", (_change, overrides) => {
    expect(keyOf(overrides)).toBe(keyOf({}));
  });

  it("tells a copy count from the start of the next printing's id", () => {
    const elevenOfOne = [
      { ...SOL_RING, scryfallId: "1a", quantity: 11 },
      { ...PONDER, scryfallId: "b", quantity: 1 },
    ];
    const oneOfEach = [
      { ...SOL_RING, scryfallId: "1a", quantity: 1 },
      { ...PONDER, scryfallId: "1b", quantity: 1 },
    ];

    expect(
      legalityQuestionOf(aDeck({ commander: null, cards: elevenOfOne })).key
    ).not.toBe(
      legalityQuestionOf(aDeck({ commander: null, cards: oneOfEach })).key
    );
  });

  it("asks nothing for a deck with no card to judge", () => {
    expect(legalityQuestionOf(aDeck({ cards: [IDEA] })).key).toBeNull();
  });

  it("names the cards judged, the command zone's included and Considering's left out", () => {
    const { heldNames } = legalityQuestionOf(
      aDeck({
        commander: TALRAND,
        partner: BARAL,
        cards: [SOL_RING, PONDER, IDEA],
      })
    );

    expect([...heldNames].toSorted()).toEqual([
      "Baral, Chief of Compliance",
      "Ponder",
      "Sol Ring",
      "Talrand, Sky Summoner",
    ]);
  });
});
