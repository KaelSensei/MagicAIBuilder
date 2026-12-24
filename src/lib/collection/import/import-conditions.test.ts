/**
 * The condition words of each app, on the collection's five grades (I-26). The
 * words come from the exports and the format notes `import-conditions.ts` cites.
 */
import { describe, expect, it } from "vitest";
import { readCondition } from "./import-conditions";

describe("readCondition", () => {
  it.each([
    ["NM", ["NM", "Near Mint", "M", "Mint"]],
    ["LP", ["LP", "Lightly Played", "Good (Lightly Played)"]],
    ["MP", ["MP", "Moderately Played", "Played"]],
    ["HP", ["HP", "Heavily Played"]],
    ["DMG", ["DMG", "DM", "D", "Damaged", "Poor"]],
  ])(
    "reads as %s the words every app but ManaBox writes for it",
    (grade, words) => {
      expect(words.map((word) => readCondition(word, "moxfield"))).toEqual(
        words.map(() => grade)
      );
    }
  );

  it.each([
    ["mint", "NM"],
    ["near_mint", "NM"],
    ["excellent", "LP"],
    ["good", "MP"],
    ["light_played", "MP"],
    ["played", "HP"],
    ["poor", "DMG"],
  ])("puts ManaBox's %s on the collection's %s", (word, grade) => {
    expect(readCondition(word, "manabox")).toBe(grade);
  });

  it("reads no condition from a word of another app's scale", () => {
    expect(readCondition("excellent", "moxfield")).toBeNull();
    expect(readCondition("damaged", "manabox")).toBeNull();
  });
});
