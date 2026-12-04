/**
 * A rule the generated-deck validator refused a list for, as one English sentence for the server
 * log (I-02 slice 3).
 *
 * AI copilot, server only. The player never reads these sentences: only the rule's code and
 * values leave the server (`rejection-rule-code`), and the wizard words them in the player's
 * language. The `server-only` marker keeps the sentences out of the browser bundle, where they
 * shipped while the wizard imported the codes from this module (#2014 follow-up).
 * Not responsible for: the codes and their values (`rejection-rule-code`).
 *
 * @module ai/rejection-rule
 */
import "server-only";
import { describeLegalityProblem } from "./commander-legality-problem";
import type {
  RejectionRule,
  RejectionRuleCode,
  RejectionRuleValues,
} from "./rejection-rule-code";

/** The English sentence of each rule, as the server log writes it. */
const SENTENCES: {
  readonly [C in RejectionRuleCode]: (values: RejectionRuleValues[C]) => string;
} = {
  invalid_structure: () => "The AI returned an invalid deck structure.",
  no_commander: () => "The generated deck has no commander.",
  card_without_name: () => "The generated deck contains a card without a name.",
  invalid_quantity: ({ card }) => `${card} has an invalid quantity.`,
  unknown_commander: ({ card }) => `The commander ${card} is not a known card.`,
  not_a_commander: ({ card }) => `${card} cannot be a commander.`,
  unknown_partner: ({ card }) => `The partner ${card} is not a known card.`,
  cannot_share_command_zone: ({ card, commander }) =>
    `${card} cannot share the command zone with ${commander}.`,
  banned: ({ card }) =>
    `${card} is ${describeLegalityProblem({ reason: "banned" })}.`,
  not_legal: ({ card }) =>
    `${card} is ${describeLegalityProblem({ reason: "not_legal" })}.`,
  preview: ({ card, releasesOn }) =>
    `${card} is ${describeLegalityProblem({ reason: "preview", releasesOn })}.`,
  too_many_cards: ({ count }) =>
    `The generated deck has ${count} ${count === 1 ? "card" : "cards"} too many and not enough basic lands to trim.`,
};

/**
 * The rule as one English sentence, for the server log. The player never reads it: the wizard
 * words the code in the player's language.
 *
 * @param rule - a rule the validator named
 * @returns for example "Sol Ring has an invalid quantity."
 */
export function describeRejectionRule<Code extends RejectionRuleCode>(
  rule: RejectionRule<Code>
): string {
  return SENTENCES[rule.code](rule.params);
}
