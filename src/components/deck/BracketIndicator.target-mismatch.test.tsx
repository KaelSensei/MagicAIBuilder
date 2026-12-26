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
import { scoreBracket } from "@/lib/deck/bracket";
import { computeDeckStats } from "@/lib/deck/stats";
import type { Deck, DeckCard } from "@/lib/deck/types";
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

/** The mean of the deck's five term scores, as the badge's bars show them. */
function termAverage(deck: Deck): number {
  const score = scoreBracket(deck, computeDeckStats(deck));
  if (score === null) throw new Error("a Commander deck has term scores");
  const terms = Object.values(score.dimensions);
  return terms.reduce((sum, term) => sum + term, 0) / terms.length;
}

/**
 * The texts of the badge's strategy warnings, in order. The "Why?" button beside one is left out:
 * `WarningWhy.test.tsx` covers it.
 */
function strategyWarnings(sectionName: string): readonly string[] {
  return within(screen.getByRole("region", { name: sectionName }))
    .getAllByRole("listitem")
    .map((item) => {
      const why = within(item).queryByRole("button")?.textContent ?? "";
      return (item.textContent ?? "").replace(why, "").trim();
    });
}

describe("the badge's target warning (I-77 11.3)", () => {
  it("stays silent for a 40-card list whose floor is under its target, however high its term average reads", () => {
    const deck = aDeckOf(aFastFortyCardList(), { targetBracket: 2 });
    // The premise: the terms alone would read above the target.
    expect(Math.round(termAverage(deck))).toBeGreaterThan(2);
    renderBadge({ deck });

    expect(strategyWarnings("Strategic suggestions")).toEqual([
      "Low land count (12): 33–38 recommended",
    ]);
  });

  it("names the estimated bracket and the target for a 40-card list whose floor is above its target, however low its term average reads", () => {
    const deck = aDeckOf(aSlowFortyCardListWithAGameChanger(), {
      targetBracket: 2,
    });
    // The premise: the terms alone would read 1, under the target.
    expect(Math.round(termAverage(deck))).toBe(1);
    renderBadge({ deck });

    expect(strategyWarnings("Strategic suggestions")).toEqual([
      "Low ramp count (0): 8–12 recommended",
      "Low card draw (0): 8–12 recommended",
      "Low land count (14): 33–38 recommended",
      "The estimated bracket (3) is above the target bracket (2).",
    ]);
  });

  it("still compares the estimate when the owner set the bracket by hand: the badge shows theirs, the warning names the estimate (1.6)", () => {
    renderBadge({
      deck: aDeckOf(aSlowFortyCardListWithAGameChanger(), {
        targetBracket: 2,
        manualBracket: 2,
      }),
    });

    expect(strategyWarnings("Strategic suggestions")).toContain(
      "The estimated bracket (3) is above the target bracket (2)."
    );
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
