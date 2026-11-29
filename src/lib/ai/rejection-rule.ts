/**
 * A rule the generated-deck validator refused a list for, as a stable code and the values its
 * sentence names (I-02 slice 3).
 *
 * AI copilot, pure. Every rule the validator applies has one code: the reply's shape
 * (`generated-deck-validation`), the command zone (`generated-deck-legality`) and the deck size
 * (`generated-deck-size`). The code is what leaves the server, so the wizard can word the rule in
 * the player's language; the English sentence is for the server log only. The owner's decision of
 * 2026-11-29 allows adding the codes to the validator, an exception to I-02 requirement 4.2 limited
 * to that: what the validator accepts and rejects does not change.
 * Not responsible for: reading a rule off the build stream (`rejection-rule-wire`), its wording for
 * the player (`BuildVerdictPanel`).
 *
 * @module ai/rejection-rule
 */
import { describeLegalityProblem } from "./commander-legality-problem";

/** A rule that names nothing but itself. */
type NoValues = Readonly<Record<string, never>>;

/**
 * A rule about one card, named as the model or Scryfall wrote it. A type, not
 * an interface, so the values pass as next-intl's `TranslationValues`.
 */
type CardValues = { readonly card: string };

/** The values each rule's sentence names, by code. */
export interface RejectionRuleValues {
  /** The reply is not a commander, a partner and a list of named cards. */
  readonly invalid_structure: NoValues;
  readonly no_commander: NoValues;
  readonly card_without_name: NoValues;
  /** A listed card's quantity is not a whole number of at least one. */
  readonly invalid_quantity: CardValues;
  readonly unknown_commander: CardValues;
  /** CR 903.3: the commander is a legendary creature, Vehicle or Spacecraft, unless its text allows it. */
  readonly not_a_commander: CardValues;
  readonly unknown_partner: CardValues;
  /** CR 702.124a: two commanders need a partner ability, such as "Choose a Background", that pairs them. */
  readonly cannot_share_command_zone: CardValues & {
    readonly commander: string;
  };
  readonly banned: CardValues;
  readonly not_legal: CardValues;
  /** Not legal only because its set is not out yet; `releasesOn` is "YYYY-MM-DD" (I-73 3.5). */
  readonly preview: CardValues & { readonly releasesOn: string };
  /** CR 903.5a: the list is over the deck size, and too few basic lands are left to cut. */
  readonly too_many_cards: { readonly count: number };
}

/** The stable code of one rule. A code is never renamed: the wizard's catalogue is keyed by it. */
export type RejectionRuleCode = keyof RejectionRuleValues;

/** One rule the validator refused a list for, with the values its sentence names. */
export type RejectionRule<Code extends RejectionRuleCode = RejectionRuleCode> =
  {
    readonly [C in Code]: {
      readonly code: C;
      readonly params: RejectionRuleValues[C];
    };
  }[Code];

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
 * Narrows a value read off the wire to a code this build knows.
 *
 * @param value - the `code` field of an untrusted rule
 * @returns whether the value is one of the codes
 */
export function isRejectionRuleCode(
  value: unknown
): value is RejectionRuleCode {
  return typeof value === "string" && Object.hasOwn(SENTENCES, value);
}

/** Every code, once each. */
export const REJECTION_RULE_CODES: readonly RejectionRuleCode[] =
  Object.keys(SENTENCES).filter(isRejectionRuleCode);

/**
 * Where the `deck` catalogue words a rule for the player.
 *
 * @param code - the rule's code
 * @returns the key under the `deck` namespace, in every locale
 */
export function rejectionRuleMessageKey(
  code: RejectionRuleCode
): `rejectedRule.${RejectionRuleCode}` {
  return `rejectedRule.${code}`;
}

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
