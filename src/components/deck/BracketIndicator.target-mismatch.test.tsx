/**
 * The badge's target warning reads the estimate the badge shows (I-77
 * requirement 11.3): on a list under 60 cards the estimate is the official
 * floor alone (2.6), so the average of the heuristic terms must not raise or
 * silence the warning. The warning names both numbers, the estimated bracket
 * and the target, in the player's language.
 *
 * Sociable, through the shared harness (`testing/bracket-audit`): each
 * fixture deck goes through `computeDeckStats`, `explainBracket` and
 * `scoreBracket` as the builder runs them. Nothing is mocked.
 */
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  aBasicLand,
  aCreature,
  aDrawCard,
  aRampCard,
  aRemovalCard,
  cards,
  drannithMagistrate,
} from "@/lib/deck/testing/bracket-decks";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckOf, renderBadge } from "./testing/bracket-audit";

/**
 * A 40-card list with no Game Changer, so its floor is 1. Its cheap ramp,
 * draw and removal give a term average of 3 or more, above a target of 2.
 */
function aFastFortyCardList(): DeckCard[] {
  return [
    ...cards(12, aBasicLand),
    ...cards(10, (i) => aRampCard(i, 1)),
    ...cards(9, (i) => aDrawCard(i, 1)),
    ...cards(9, (i) => aRemovalCard(i, 1)),
  ];
}

/**
 * A 40-card list with one Game Changer, so its floor is 3. Its expensive
 * creatures and no ramp, draw or removal give a term average of 1, below a
 * target of 2.
 */
function aSlowFortyCardListWithAGameChanger(): DeckCard[] {
  return [
    ...cards(14, aBasicLand),
    ...cards(25, (i) => aCreature(i, 5)),
    drannithMagistrate(),
  ];
}

/** The texts of the badge's strategy warnings, in order. */
function strategyWarnings(sectionName: string): readonly (string | null)[] {
  return within(screen.getByRole("region", { name: sectionName }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);
}

describe("the badge's target warning (I-77 11.3)", () => {
  it("stays silent for a 40-card list whose floor is under its target, however high its term average reads", () => {
    renderBadge({ deck: aDeckOf(aFastFortyCardList(), { targetBracket: 2 }) });

    expect(strategyWarnings("Strategic suggestions")).toEqual([
      "Low land count (12) — recommend 33–38",
    ]);
  });

  it("names the estimated bracket and the target for a 40-card list whose floor is above its target, however low its term average reads", () => {
    renderBadge({
      deck: aDeckOf(aSlowFortyCardListWithAGameChanger(), {
        targetBracket: 2,
      }),
    });

    expect(strategyWarnings("Strategic suggestions")).toEqual([
      "Low ramp count (0) — recommend 8–12",
      "Low card draw (0) — recommend 8–12",
      "Low land count (14) — recommend 33–38",
      "The estimated bracket (3) is above the target bracket (2).",
    ]);
  });

  it("words the warning in French", () => {
    renderBadge({
      deck: aDeckOf(aSlowFortyCardListWithAGameChanger(), {
        targetBracket: 2,
      }),
      locale: "fr",
    });

    expect(strategyWarnings("Suggestions stratégiques")).toContain(
      "Le bracket estimé (3) dépasse le bracket cible (2)."
    );
  });
});
