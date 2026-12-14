import { describe, expect, it } from "vitest";
import { currentCommanderRules } from "./commander-rules-versions";
import { GAME_CHANGER_CATEGORIES } from "./game-changer-categories";

// Expected counts: "Game Changer categorization" in Wizards' article of 2026-12-14 (URL in the module).

describe("the categories of the Game Changers (#2127)", () => {
  it("puts each Game Changer in force in exactly one category", () => {
    const sorted = GAME_CHANGER_CATEGORIES.flatMap(({ cards }) => cards);

    expect(sorted.toSorted()).toEqual(
      currentCommanderRules().gameChangers.toSorted()
    );
  });

  it.each([
    ["disruption", 17],
    ["tutors", 15],
    ["resourceAdvantage", 11],
    ["permanentFastMana", 12],
    ["comboPieces", 4],
  ])("holds the published number of cards under %s", (id, count) => {
    expect(
      GAME_CHANGER_CATEGORIES.find((category) => category.id === id)?.cards
    ).toHaveLength(count);
  });

  it("lists the cards of a category in name order", () => {
    for (const { cards } of GAME_CHANGER_CATEGORIES) {
      expect(cards).toEqual(
        cards.toSorted((left, right) => left.localeCompare(right, "en"))
      );
    }
  });
});
