/**
 * A sealed list opened as a working copy (I-17 2.1, I-39 4.2 and 4.3).
 */
import { describe, expect, it } from "vitest";
import { countDeckCards } from "@/lib/deck/deck-size";
import { CALLING_ALL_ANGELS } from "@/lib/precon/foundations-commander/calling-all-angels";
import { TRAMPLESAURUS_REX } from "@/lib/precon/foundations-commander/tramplesaurus-rex";
import { sampleCards } from "@/test/sample-cards";
import { cardLinesOf } from "./foundations-commander/sealed-list";
import { workingCopyOf } from "./working-copy";

const ANGELS = cardLinesOf(CALLING_ALL_ANGELS);

const WORDS = {
  name: "Calling All Angels (sample)",
  description: "Sample deck.",
  tags: ["sample"],
};

describe("workingCopyOf", () => {
  it.each([
    [CALLING_ALL_ANGELS, "Giada, Font of Hope", "Plains", 32],
    [TRAMPLESAURUS_REX, "Ghalta, Primal Hunger", "Forest", 32],
  ] as const)(
    "holds the 100 sealed cards of $name, led by its commander",
    (list, commander, basic, basics) => {
      const deck = workingCopyOf(cardLinesOf(list), sampleCards(list), WORDS);

      // CR 903.5a: 100 cards, the commander included.
      expect(deck && countDeckCards(deck)).toBe(100);
      expect(deck?.commander?.name).toBe(commander);
      const copies = deck?.cards
        .filter((card) => card.name === basic)
        .reduce((sum, card) => sum + card.quantity, 0);
      expect(copies).toBe(basics);
    }
  );

  it("carries the words given to it", () => {
    const deck = workingCopyOf(ANGELS, sampleCards(CALLING_ALL_ANGELS), WORDS);

    expect(deck).toMatchObject({
      name: "Calling All Angels (sample)",
      description: "Sample deck.",
      tags: ["sample"],
    });
  });

  // I-57 2.1: the sealed list names the printing of every card.
  it("records on every row that the list names its printing", () => {
    const deck = workingCopyOf(ANGELS, sampleCards(CALLING_ALL_ANGELS), WORDS);

    const rows = [deck?.commander, ...(deck?.cards ?? [])];
    expect(new Set(rows.map((row) => row?.printingSource))).toEqual(
      new Set(["source"])
    );
  });

  it("is no deck at all when one of its cards was not found", () => {
    const allButOne = sampleCards(CALLING_ALL_ANGELS).slice(0, -1);

    expect(workingCopyOf(ANGELS, allButOne, WORDS)).toBeNull();
  });

  it("is no deck when the list names two commanders, which the copy could not both seat", () => {
    const twoLeaders = ANGELS.map((line, index) =>
      index < 2 ? { ...line, zone: "commander" as const } : line
    );

    expect(
      workingCopyOf(twoLeaders, sampleCards(CALLING_ALL_ANGELS), WORDS)
    ).toBeNull();
  });
});
