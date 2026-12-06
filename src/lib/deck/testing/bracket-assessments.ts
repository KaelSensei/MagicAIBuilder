/**
 * Bracket assessments for the tests of the surfaces that show one: the
 * builder's badge, its audit and the summary bar (I-77 slice 2).
 *
 * `assessed` runs `computeDeckStats` and `explainBracket` as
 * `useDeckBracketAssessment` does, so a sociable test reads the real
 * assessment of its fixture deck. `anAssessmentEstimating` is for a test that
 * only needs the badge or the bar to show a given number.
 *
 * @module deck/testing/bracket-assessments
 */
import type { BracketLevel } from "@/lib/constants/brackets";
import type { BracketAssessment } from "@/lib/deck/bracket-assessment";
import { explainBracket, type ComboData } from "@/lib/deck/explain-bracket";
import { computeDeckStats } from "@/lib/deck/stats";
import type { Deck } from "@/lib/deck/types";
import { aDeck } from "@/test/builders/deck";
import { aCoreList } from "./bracket-decks";

/** A combo lookup that answered and found no combo. */
export const NO_COMBO: ComboData = {
  kind: "found",
  combos: [],
  fetchedAt: null,
};

/**
 * The assessment of a Commander deck, as the builder computes it.
 *
 * @param deck - a deck of a format with bracket scoring
 * @param comboData - the combo lookup's reading; no combo found by default
 * @throws when the deck's format has no bracket scoring
 */
export function assessed(
  deck: Deck,
  comboData: ComboData = NO_COMBO
): BracketAssessment {
  const assessment = explainBracket({
    deck,
    stats: computeDeckStats(deck),
    comboData,
  });
  if (assessment === null) throw new Error("a Commander deck is assessed");
  return assessment;
}

/**
 * The Core list's assessment with its estimate set to `estimate`, for a test
 * of what a surface does with the number, not of how it is reached.
 *
 * @param estimate - the estimate the surface should show
 */
export function anAssessmentEstimating(
  estimate: BracketLevel
): BracketAssessment {
  return { ...assessed(aDeck({ cards: aCoreList() })), estimate };
}
