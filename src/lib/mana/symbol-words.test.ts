/**
 * The symbols of a card in words (I-24 requirement 1): each kind of mana
 * symbol, the tap and untap symbols, and a symbol the app does not know.
 */
import { describe, expect, it } from "vitest";
import { symbolInWords, type SymbolWords } from "./symbol-words";

const ENGLISH: SymbolWords = {
  colors: {
    W: "White",
    U: "Blue",
    B: "Black",
    R: "Red",
    G: "Green",
    C: "Colorless",
  },
  snow: "Snow",
  life: "2 life",
  tap: "Tap",
  untap: "Untap",
  energy: "Energy",
  either: (choices) => choices.join(" or "),
};

describe("symbolInWords", () => {
  it.each([
    ["3", "3"],
    ["X", "X"],
    ["G", "Green"],
    ["C", "Colorless"],
    ["S", "Snow"],
    // CR 107.4e: a hybrid symbol is paid in one of two ways.
    ["W/U", "White or Blue"],
    ["2/W", "2 or White"],
    ["C/R", "Colorless or Red"],
    // CR 107.4f: a Phyrexian symbol is paid with a colour or 2 life.
    ["B/P", "Black or 2 life"],
    ["G/U/P", "Green or Blue or 2 life"],
    // CR 107.5, 107.6 and 107.14.
    ["T", "Tap"],
    ["Q", "Untap"],
    ["E", "Energy"],
  ])("says {%s} as '%s'", (symbol, words) => {
    expect(symbolInWords(symbol, ENGLISH)).toBe(words);
  });

  it("keeps the letters of a symbol it does not know", () => {
    expect(symbolInWords("CHAOS", ENGLISH)).toBe("CHAOS");
  });
});
