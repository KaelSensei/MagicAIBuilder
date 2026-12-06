/**
 * Whether a deck's estimated bracket is above its target bracket, the one
 * case the bracket badge warns about (I-77 requirement 11.3).
 *
 * Deck analysis, pure. It compares the target with the estimate the badge
 * shows (`BracketAssessment.estimate`: the floors alone under 60 cards, else
 * the higher of the floor and the rounded heuristic), never with the
 * unfloored average of the terms, so the warning and the number on screen
 * never disagree. The Comprehensive Rules have no bracket rule: the brackets
 * are a Wizards of the Coast guideline for Commander, so no CR number applies.
 *
 * Not responsible for: the wording, which the badge's warnings give in the
 * player's language (`BracketWarnings`).
 *
 * @module deck/target-mismatch
 */
import type { BracketLevel } from "@/lib/constants/brackets";

/** An estimate above the deck's target, with both numbers for the warning. */
export interface TargetMismatch {
  /** The estimated bracket, the one the badge shows. */
  readonly estimate: BracketLevel;
  /** The bracket the owner builds for. */
  readonly target: BracketLevel;
}

/**
 * The mismatch between a deck's estimate and its target, if the estimate is
 * above the target.
 *
 * An estimate at or under the target is not a mismatch: a deck may sit below
 * the bracket its owner aims for.
 *
 * @param estimate - the estimate the badge shows (`BracketAssessment.estimate`)
 * @param target - the deck's target bracket; none gives no mismatch
 * @returns both numbers when the estimate is above the target, otherwise null
 */
export function targetMismatch(
  estimate: BracketLevel,
  target: BracketLevel | null | undefined
): TargetMismatch | null {
  if (target == null || estimate <= target) return null;
  return { estimate, target };
}
