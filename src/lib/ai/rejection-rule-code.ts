/**
 * A rule the generated-deck validator refused a list for, as a stable code and the values its
 * sentence names (I-02 slice 3).
 *
 * AI copilot, pure, shared by the server and the wizard. Every rule the validator applies has one
 * code: the reply's shape (`generated-deck-validation`), the command zone
 * (`generated-deck-legality`) and the deck size (`generated-deck-size`). The code is what leaves
 * the server, so the wizard can word the rule in the player's language. This module holds no
 * sentence: the wizard imports it, so everything it holds ships to the browser (#2014 follow-up).
 * The owner's decision of 2026-11-29 allows adding the codes to the validator, an exception to
 * I-02 requirement 4.2 limited to that: what the validator accepts and rejects does not change.
 * Not responsible for: the English sentence of the server log (`rejection-rule`), reading a rule
 * off the build stream (`rejection-rule-wire`), its wording for the player (`BuildVerdictPanel`).
 *
 * @module ai/rejection-rule-code
 */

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

/** Every code, keyed by itself; the mapped type makes a code missing here a compile error. */
const KNOWN_CODES: { readonly [C in RejectionRuleCode]: C } = {
  invalid_structure: "invalid_structure",
  no_commander: "no_commander",
  card_without_name: "card_without_name",
  invalid_quantity: "invalid_quantity",
  unknown_commander: "unknown_commander",
  not_a_commander: "not_a_commander",
  unknown_partner: "unknown_partner",
  cannot_share_command_zone: "cannot_share_command_zone",
  banned: "banned",
  not_legal: "not_legal",
  preview: "preview",
  too_many_cards: "too_many_cards",
};

/** Every code, once each. */
export const REJECTION_RULE_CODES: readonly RejectionRuleCode[] =
  Object.values(KNOWN_CODES);

/**
 * Narrows a value read off the wire to a code this build knows.
 *
 * @param value - the `code` field of an untrusted rule
 * @returns whether the value is one of the codes
 */
export function isRejectionRuleCode(
  value: unknown
): value is RejectionRuleCode {
  return typeof value === "string" && Object.hasOwn(KNOWN_CODES, value);
}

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
