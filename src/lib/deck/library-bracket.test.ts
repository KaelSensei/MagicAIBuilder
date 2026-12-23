/** The bracket My Decks reads for a deck: its card, its sort and its filter agree on it. */
import { describe, expect, it } from "vitest";
import { aDeck } from "@/test/builders/deck";
import { ALL_FORMATS } from "./formats";
import { libraryBracket } from "./library-bracket";

describe("libraryBracket", () => {
  it("is the target, which nobody set by hand", () => {
    expect(
      libraryBracket(aDeck({ targetBracket: 2, manualBracket: null }))
    ).toEqual({ level: 2, setByHand: false });
  });

  it("is the bracket set by hand before the target", () => {
    expect(
      libraryBracket(aDeck({ targetBracket: 2, manualBracket: 4 }))
    ).toEqual({ level: 4, setByHand: true });
  });

  // Wizards describes the brackets for Commander games only
  // (https://magic.wizards.com/en/formats/commander, read 2026-12-23), and Oathbreaker's
  // committee calls them "exclusive to Commander"
  // (https://oathbreakermtg.org/oathbreaker-not-utilizing-game-changers/, read 2026-12-23).
  it("exists in Commander only, even when one was set by hand before a change of format", () => {
    const withBracket = ALL_FORMATS.filter(
      (format) => libraryBracket(aDeck({ format, manualBracket: 4 })) !== null
    );

    expect(withBracket).toEqual(["commander"]);
  });
});
