/**
 * When a second AI analysis reuses the first one's answer: only while nothing
 * the request reads has changed.
 */
import { describe, expect, it } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { hashDeckState } from "./analysis-key";

const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring" });
const OPT = aDeckCard({ id: "opt", name: "Opt" });
const DECK = {
  targetBracket: 3,
  cards: [SOL_RING, OPT],
} satisfies Partial<Deck>;
const BRIEF = { theme: "", playPattern: "", dislikes: "" };
const FIRST = hashDeckState(aDeck(DECK), 3);

describe("hashDeckState", () => {
  it("is the same for the same cards in another order, and for an empty brief", () => {
    expect(hashDeckState(aDeck({ ...DECK, cards: [OPT, SOL_RING] }), 3)).toBe(
      FIRST
    );
    expect(hashDeckState(aDeck(DECK), 3, { brief: BRIEF })).toBe(FIRST);
  });

  it.each([
    ["the cards", hashDeckState(aDeck({ ...DECK, cards: [OPT] }), 3)],
    ["the commander", hashDeckState(aDeck({ ...DECK, commander: OPT }), 3)],
    ["the partner", hashDeckState(aDeck({ ...DECK, partner: OPT }), 3)],
    ["the target", hashDeckState(aDeck({ ...DECK, targetBracket: 4 }), 3)],
    ["the budget", hashDeckState(aDeck({ ...DECK, budget: 50 }), 3)],
    ["the estimated bracket", hashDeckState(aDeck(DECK), 4)],
    ["the price limit", hashDeckState(aDeck(DECK), 3, { budgetPerCard: 5 })],
    [
      "the archetype",
      hashDeckState(aDeck(DECK), 3, { archetypeOverride: "Tokens" }),
    ],
    [
      "the theme",
      hashDeckState(aDeck(DECK), 3, { brief: { ...BRIEF, theme: "Elves" } }),
    ],
    [
      "the play pattern",
      hashDeckState(aDeck(DECK), 3, {
        brief: { ...BRIEF, playPattern: "Fast" },
      }),
    ],
    [
      "the dislikes",
      hashDeckState(aDeck(DECK), 3, { brief: { ...BRIEF, dislikes: "Stax" } }),
    ],
    [
      "the question",
      hashDeckState(aDeck(DECK), 3, { question: { type: "weakest-card" } }),
    ],
  ])("changes with %s", (_what, key) => {
    expect(key).not.toBe(FIRST);
  });

  it("tells one asked card from another", () => {
    const about = (cardName: string) =>
      hashDeckState(aDeck(DECK), 3, {
        question: { type: "why-card", cardName },
      });

    expect(about("Opt")).not.toBe(about("Sol Ring"));
  });
});
