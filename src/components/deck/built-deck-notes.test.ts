/** What the wizard says of the printings of a deck it filled (I-57 requirements 3.4 and 3.5). */
import { describe, expect, it } from "vitest";
import type { DeckRows } from "@/lib/deck/added-printings";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { NO_NOTES, notesOnDeck } from "./built-deck-notes";

const EMPTY: DeckRows = aDeck();
const FILLED: DeckRows = aDeck({
  cards: [
    aDeckCard({
      id: "ring",
      name: "Sol Ring",
      price: 9,
      printingSource: "pin",
    }),
    aDeckCard({
      id: "signet",
      name: "Arcane Signet",
      price: 2,
      printingSource: "legacy",
    }),
  ],
});
const PINNED = { copies: 1, names: ["Sol Ring"] };
const OVER_FIVE = {
  maxPerCard: 5,
  over: [{ name: "Sol Ring", price: 9 }],
  unpriced: [],
};

/** The notes on the deck above, under a limit of $5. */
const notes = (hasRule: boolean, hasPinned: boolean) =>
  notesOnDeck({
    before: EMPTY,
    after: FILLED,
    asked: { hasRule, hasPinned },
    maxPerCard: 5,
  });

describe("notesOnDeck", () => {
  it("counts every card for a player with a rule", () => {
    expect(notes(true, true)).toEqual({
      printings: new Map([
        ["pin", PINNED],
        ["legacy", { copies: 1, names: ["Arcane Signet"] }],
      ]),
      budgetCheck: OVER_FIVE,
    });
  });

  it("counts the pinned cards alone for a player without one", () => {
    expect(notes(false, true)).toEqual({
      printings: new Map([["pin", PINNED]]),
      budgetCheck: OVER_FIVE,
    });
  });

  it("checks the limit for a player with neither, and says nothing of the printings", () => {
    expect(notes(false, false)).toEqual({
      printings: null,
      budgetCheck: OVER_FIVE,
    });
  });

  it.each([
    ["before", { before: undefined, after: FILLED }],
    ["after", { before: EMPTY, after: undefined }],
  ])("says nothing when the deck is not held %s the save", (_when, decks) => {
    const asked = { hasRule: true, hasPinned: true };

    expect(NO_NOTES).toEqual({ printings: null, budgetCheck: null });
    expect(notesOnDeck({ ...decks, asked, maxPerCard: 5 })).toBe(NO_NOTES);
  });
});
