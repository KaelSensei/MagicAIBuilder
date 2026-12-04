/**
 * The generated-deck validator refused the list.
 *
 * The stream carries `rules` as codes, which the verdict panel words in the
 * player's language, instead of a generic build failure (I-02 slice 3). An
 * unexpected failure stays a different error.
 *
 * @module ai/generated-deck-rejected
 */
import type { RejectionRule } from "./rejection-rule-code";

export class GeneratedDeckRejectedError extends Error {
  readonly rules: readonly RejectionRule[];

  /**
   * @param rules - the rules the validator named; empty when it named none
   */
  constructor(rules: readonly RejectionRule[]) {
    super("Generated deck rejected");
    this.name = "GeneratedDeckRejectedError";
    this.rules = rules;
  }
}
