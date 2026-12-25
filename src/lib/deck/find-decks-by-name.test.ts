import { describe, expect, it } from "vitest";
import { findDecksByName } from "./find-decks-by-name";

/** Decks named in the order given, the most recently updated first. */
function decksNamed(...names: readonly string[]) {
  return names.map((name) => ({ id: name, name }));
}

/** The names found for a line, at most `limit` of them. */
function found(
  names: readonly string[],
  line: string,
  limit = 3
): readonly string[] {
  return findDecksByName(decksNamed(...names), line, limit).map(
    (deck) => deck.name
  );
}

describe("findDecksByName", () => {
  it.each([
    ["case", "Kaalia of the Vast", "KAALIA"],
    ["accents in the name", "Éowyn et ses alliés", "eowyn allies"],
    ["accents in the line", "Eowyn", "éowyn"],
    ["a ligature in the name", "Æther Storm", "aether"],
    ["a ligature in the line", "Aether Storm", "æther"],
    ["the curly apostrophe", "Praetors’ Voice", "praetors'"],
    ["spaces around and inside", "Mono  Red Goblins", "  mono red  "],
  ])("finds a deck whatever %s", (_what, name, line) => {
    expect(found([name], line)).toEqual([name]);
  });

  it("asks for every word, in any order", () => {
    const names = ["Atraxa Counters", "Atraxa Infect"];

    expect(found(names, "counters atraxa")).toEqual(["Atraxa Counters"]);
    expect(found(names, "atraxa dragons")).toEqual([]);
  });

  it("looks for whole words, not for their letters", () => {
    expect(found(["Salt"], "last")).toEqual([]);
  });

  it("finds a name that writes no space between its words", () => {
    expect(found(["青白コントロール"], "コントロール")).toEqual([
      "青白コントロール",
    ]);
  });

  it("puts the exact name first, then the names that start with the line, then the others", () => {
    expect(
      found(["My Dragons", "Dragons of Tarkir", "Dragons"], "dragons")
    ).toEqual(["Dragons", "Dragons of Tarkir", "My Dragons"]);
  });

  it("takes a name with a doubled space for the exact name", () => {
    expect(found(["Elves 10", "Elves  1"], "elves 1")).toEqual([
      "Elves  1",
      "Elves 10",
    ]);
  });

  it("keeps the order it was given between names that match as well", () => {
    expect(found(["Elves 2", "Elves 1", "Elves 3"], "elves")).toEqual([
      "Elves 2",
      "Elves 1",
      "Elves 3",
    ]);
  });

  it("returns at most the number asked for, the best ones", () => {
    expect(found(["Old Elves", "Elves 1", "Elves"], "elves", 2)).toEqual([
      "Elves",
      "Elves 1",
    ]);
  });

  it.each(["", "   ", "e", " e "])(
    "finds nothing for %j, too short to be a name",
    (line) => {
      expect(found(["e", "Elves"], line)).toEqual([]);
    }
  );

  it("finds a two-letter name", () => {
    expect(found(["UR"], "ur")).toEqual(["UR"]);
  });
});
