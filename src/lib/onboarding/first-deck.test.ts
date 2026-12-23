/** Whose deck gets the first deck checklist (I-39 functional requirement 5.1). */
import { describe, expect, it } from "vitest";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { isFirstDeck } from "./first-deck";

describe("isFirstDeck", () => {
  it.each([
    {
      name: "the guest deck, whatever the library",
      deckId: GUEST_DECK_ID,
      decks: [GUEST_DECK_ID, "a", "b"],
      isLibraryWhole: false,
      expected: true,
    },
    {
      name: "an account's only deck",
      deckId: "a",
      decks: ["a"],
      isLibraryWhole: true,
      expected: true,
    },
    {
      name: "an account's only deck beside a guest deck left in the browser",
      deckId: "a",
      decks: ["a", GUEST_DECK_ID],
      isLibraryWhole: true,
      expected: true,
    },
    {
      name: "one of two decks",
      deckId: "a",
      decks: ["a", "b"],
      isLibraryWhole: true,
      expected: false,
    },
    {
      name: "the one deck held before the library is read whole",
      deckId: "a",
      decks: ["a"],
      isLibraryWhole: false,
      expected: false,
    },
  ])("$name: $expected", ({ deckId, decks, isLibraryWhole, expected }) => {
    const held = Object.fromEntries(decks.map((id) => [id, {}]));

    expect(isFirstDeck(deckId, { decks: held, isLibraryWhole })).toBe(expected);
  });
});
