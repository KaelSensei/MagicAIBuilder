/**
 * A sample deck opened as a working copy (I-39 requirements 4.2 and 4.3).
 */
import { describe, expect, it } from "vitest";
import { countDeckCards } from "@/lib/deck/deck-size";
import { CALLING_ALL_ANGELS } from "@/lib/precon/foundations-commander/calling-all-angels";
import { TRAMPLESAURUS_REX } from "@/lib/precon/foundations-commander/tramplesaurus-rex";
import { sampleCards } from "@/test/sample-cards";
import { sampleDeckCopy } from "./sample-deck-copy";

const WORDS = {
  name: "Calling All Angels (sample)",
  description: "Sample deck.",
  tag: "sample",
};

describe("sampleDeckCopy", () => {
  it.each([
    [CALLING_ALL_ANGELS, "Giada, Font of Hope", "Plains", 32],
    [TRAMPLESAURUS_REX, "Ghalta, Primal Hunger", "Forest", 32],
  ] as const)(
    "holds the 100 sealed cards of $name, led by its commander",
    (list, commander, basic, basics) => {
      const deck = sampleDeckCopy(list, sampleCards(list), WORDS);

      // CR 903.5a: 100 cards, the commander included.
      expect(deck && countDeckCards(deck)).toBe(100);
      expect(deck?.commander?.name).toBe(commander);
      const copies = deck?.cards
        .filter((card) => card.name === basic)
        .reduce((sum, card) => sum + card.quantity, 0);
      expect(copies).toBe(basics);
    }
  );

  it("carries the words that label it a sample", () => {
    const deck = sampleDeckCopy(
      CALLING_ALL_ANGELS,
      sampleCards(CALLING_ALL_ANGELS),
      WORDS
    );

    expect(deck).toMatchObject({
      name: "Calling All Angels (sample)",
      description: "Sample deck.",
      tags: ["sample"],
    });
  });

  it("is no deck at all when one of its cards was not found", () => {
    const allButOne = sampleCards(CALLING_ALL_ANGELS).slice(0, -1);

    expect(sampleDeckCopy(CALLING_ALL_ANGELS, allButOne, WORDS)).toBeNull();
  });
});
