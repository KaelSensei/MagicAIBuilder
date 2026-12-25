import { describe, expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  activeOptionIndex,
  moveHighlight,
  quickAddOptions,
} from "./quick-add-options";

const SOL_RING = aScryfallCard({ id: "sol", name: "Sol Ring" });
const SIGNET = aScryfallCard({ id: "signet", name: "Arcane Signet" });
const KAALIA = { id: "kaalia", name: "Kaalia" };
const ATRAXA = { id: "atraxa", name: "Atraxa" };

const CARDS_AND_DECKS = quickAddOptions([SOL_RING, SIGNET], [KAALIA, ATRAXA]);
const UNDO = {
  id: "undo",
  name: "Undo",
  words: "",
  shortcut: "Ctrl+Z",
  unavailable: null,
  run: () => undefined,
};
const ALL_KINDS = quickAddOptions([SOL_RING, SIGNET], [KAALIA], [UNDO]);
const COMMANDS_ONLY = quickAddOptions([], [], [UNDO]);
const DECKS_ONLY = quickAddOptions([], [KAALIA, ATRAXA]);

describe("quickAddOptions", () => {
  it("lists the cards, then the decks, each under a key of its own", () => {
    expect(CARDS_AND_DECKS).toEqual([
      { kind: "card", key: "sol", card: SOL_RING },
      { kind: "card", key: "signet", card: SIGNET },
      { kind: "deck", key: "deck-kaalia", deck: KAALIA },
      { kind: "deck", key: "deck-atraxa", deck: ATRAXA },
    ]);
  });
});

describe("the commands, after the cards and the decks", () => {
  it("are listed last", () => {
    expect(ALL_KINDS.map((option) => option.key)).toEqual([
      "sol",
      "signet",
      "deck-kaalia",
      "command-undo",
    ]);
  });

  it("are never highlighted by themselves, even when no card answers", () => {
    for (const noCardFound of [true, false]) {
      expect(activeOptionIndex(COMMANDS_ONLY, { key: null, noCardFound })).toBe(
        -1
      );
    }
    expect(
      activeOptionIndex(COMMANDS_ONLY, {
        key: "command-undo",
        noCardFound: false,
      })
    ).toBe(0);
  });

  it.each([
    [0, 2],
    [2, 3],
    [3, 3],
  ])("Page Down goes group by group: from option %i to %i", (from, to) => {
    expect(moveHighlight(ALL_KINDS, from, "PageDown")).toBe(ALL_KINDS[to]);
  });

  it("are entered with Page Down when nothing is highlighted", () => {
    expect(moveHighlight(COMMANDS_ONLY, -1, "PageDown")).toBe(COMMANDS_ONLY[0]);
  });
});

describe("activeOptionIndex", () => {
  it.each([
    ["nothing chosen yet", null, 0],
    ["the chosen card", "signet", 1],
    ["the chosen deck", "deck-atraxa", 3],
    ["a choice that is no longer listed", "no-longer-listed", 0],
  ])("highlights, for %s, the right option", (_what, key, index) => {
    expect(
      activeOptionIndex(CARDS_AND_DECKS, { key, noCardFound: false })
    ).toBe(index);
  });

  it("highlights no deck by itself while cards may still come", () => {
    expect(
      activeOptionIndex(DECKS_ONLY, { key: null, noCardFound: false })
    ).toBe(-1);
  });

  it("keeps the first deck the player chose while cards may still come", () => {
    expect(
      activeOptionIndex(DECKS_ONLY, { key: "deck-kaalia", noCardFound: false })
    ).toBe(0);
  });

  it("highlights the first deck once the search has found no card", () => {
    expect(
      activeOptionIndex(DECKS_ONLY, { key: null, noCardFound: true })
    ).toBe(0);
  });

  it("highlights nothing in an empty list", () => {
    expect(activeOptionIndex([], { key: null, noCardFound: true })).toBe(-1);
    expect(activeOptionIndex([], { key: "sol", noCardFound: true })).toBe(-1);
  });
});

describe("moveHighlight", () => {
  it.each([
    ["ArrowDown", 0, 1],
    ["ArrowDown", 1, 2],
    ["ArrowDown", 3, 3],
    ["ArrowUp", 2, 1],
    ["ArrowUp", 0, 0],
    ["PageDown", 0, 2],
    ["PageDown", 3, 2],
    ["PageUp", 3, 0],
  ])("%s from option %i goes to option %i", (key, from, to) => {
    expect(moveHighlight(CARDS_AND_DECKS, from, key)).toBe(CARDS_AND_DECKS[to]);
  });

  it("enters a list with nothing highlighted from its top", () => {
    expect(moveHighlight(DECKS_ONLY, -1, "ArrowDown")).toBe(DECKS_ONLY[0]);
    expect(moveHighlight(DECKS_ONLY, -1, "ArrowUp")).toBe(DECKS_ONLY[0]);
  });

  it("leaves Page Down alone when no deck is listed", () => {
    expect(
      moveHighlight(quickAddOptions([SOL_RING], []), 0, "PageDown")
    ).toBeUndefined();
  });

  it("moves nothing for another key, or in an empty list", () => {
    expect(moveHighlight(CARDS_AND_DECKS, 0, "Enter")).toBeUndefined();
    expect(moveHighlight([], -1, "ArrowDown")).toBeUndefined();
    expect(moveHighlight([], -1, "PageUp")).toBeUndefined();
  });
});
