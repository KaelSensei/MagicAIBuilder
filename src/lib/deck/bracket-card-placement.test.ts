/**
 * Who placed a card the estimate counts (I-77 requirement 2.5), for a card with two parts on one
 * side: a card just added must read as a rule's choice, not as the owner's.
 */
import { describe, expect, it } from "vitest";

import { placementOf } from "./bracket-card-placement";
import { CUT_RIBBONS } from "./fixtures/two-part-cards";
import { makeDeckCard } from "./store-card-faces";

/** Scryfall's card with a second half that would win the category if it were read. */
const CUT_THEN_WIN = {
  ...CUT_RIBBONS,
  card_faces: CUT_RIBBONS.card_faces?.map((face, index) =>
    index === 0 ? face : { ...face, oracle_text: "You win the game." }
  ),
};

describe("placementOf — a split card (CR 709)", () => {
  it("is placed by the rule that read its first half when it was added", () => {
    const card = makeDeckCard(CUT_THEN_WIN);

    expect(placementOf(card)).toEqual({
      by: "rule",
      cardId: CUT_RIBBONS.id,
      name: "Cut // Ribbons",
      ruleId: "categories/removal",
    });
  });

  it("is placed by the owner once moved to another category", () => {
    const card = { ...makeDeckCard(CUT_THEN_WIN), category: "draw" as const };

    expect(placementOf(card).by).toBe("owner");
  });
});
