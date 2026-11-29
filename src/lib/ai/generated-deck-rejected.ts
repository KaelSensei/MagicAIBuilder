/**
 * The generated-deck validator refused the list.
 *
 * The stream shows `rules` on the verdict panel instead of a generic build
 * failure (I-02 slice 3). An unexpected failure stays a different error.
 *
 * @module ai/generated-deck-rejected
 */
export class GeneratedDeckRejectedError extends Error {
  readonly rules: readonly string[];

  /**
   * @param rules - the rules the validator named; empty when it named none
   */
  constructor(rules: readonly string[]) {
    super("Generated deck rejected");
    this.name = "GeneratedDeckRejectedError";
    this.rules = rules;
  }
}
