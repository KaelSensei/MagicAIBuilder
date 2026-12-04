/**
 * The verdict a generated deck shows after its checks (I-02 slice 3).
 *
 * Passed means nothing was changed. Corrected means the list was repaired
 * and can be saved. Rejected means the deck is not saved. A rejection that
 * names no rule stays rejected: it is never shown as passed (requirement 2.1).
 * The correction count is the whole verdict's, so the panel can put it at
 * the top (requirement 2.3).
 *
 * @module ai/build-verdict
 */
import type { RejectionRule } from "./rejection-rule-code";

/** What the player is shown after a generated deck is checked. */
export type ShownBuildVerdict<Correction = unknown> =
  | { readonly status: "passed"; readonly correctionCount: 0 }
  | {
      readonly status: "corrected";
      readonly correctionCount: number;
      readonly corrections: readonly Correction[];
    }
  | { readonly status: "rejected"; readonly rules: readonly RejectionRule[] };

/**
 * The verdict for a deck the check accepted.
 *
 * @param corrections - the changes the check made, in list order; empty when it made none
 * @returns passed when nothing changed, otherwise corrected with the count
 */
export function verdictForAcceptedDeck<Correction>(
  corrections: readonly Correction[]
): Exclude<ShownBuildVerdict<Correction>, { status: "rejected" }> {
  if (corrections.length === 0) {
    return { status: "passed", correctionCount: 0 };
  }
  return {
    status: "corrected",
    correctionCount: corrections.length,
    corrections,
  };
}

/**
 * The verdict for a deck the check refused.
 *
 * @param rules - the rules the check named, as codes; empty when it named none
 * @returns rejected, including when `rules` is empty
 */
export function verdictForRejectedDeck(
  rules: readonly RejectionRule[]
): Extract<ShownBuildVerdict<never>, { status: "rejected" }> {
  return { status: "rejected", rules };
}
