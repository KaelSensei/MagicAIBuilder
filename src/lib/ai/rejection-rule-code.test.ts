/**
 * The rule codes the wizard reads off the build stream live apart from the English sentences of
 * the server log (I-02 slice 3, follow-up of #2014). The client's list and the server's describer
 * must know the same codes: a code the client lacks is a rule the player never sees, and a code
 * the describer lacks is a log line that throws.
 *
 * The sample table below and the describer's sentence table share one mapped type over
 * `RejectionRuleCode`, so the compiler already refuses a code one has and the other lacks; these
 * tests hold the same promise at runtime, against the list the client really ships.
 */
import { describe, expect, it } from "vitest";
import { describeRejectionRule } from "./rejection-rule";
import {
  REJECTION_RULE_CODES,
  isRejectionRuleCode,
  type RejectionRule,
  type RejectionRuleCode,
  type RejectionRuleValues,
} from "./rejection-rule-code";

/** The values of one rule of each code, as the route sends them. */
const SAMPLE_VALUES: {
  readonly [C in RejectionRuleCode]: RejectionRuleValues[C];
} = {
  invalid_structure: {},
  no_commander: {},
  card_without_name: {},
  invalid_quantity: { card: "Sol Ring" },
  unknown_commander: { card: "Totally Real Commander" },
  not_a_commander: { card: "Grizzly Bears" },
  unknown_partner: { card: "Totally Real Partner" },
  cannot_share_command_zone: {
    card: "Thrasios, Triton Hero",
    commander: "Talrand, Sky Summoner",
  },
  banned: { card: "Leovold, Emissary of Trest" },
  not_legal: { card: "Unsanctioned Legend" },
  preview: { card: "Tidewater Admiral", releasesOn: "2027-02-05" },
  too_many_cards: { count: 3 },
};

/** Every code the describer's table is keyed by, read off the sample table of the same type. */
const DESCRIBED_CODES = Object.keys(SAMPLE_VALUES);

function sampleRule<Code extends RejectionRuleCode>(
  code: Code
): RejectionRule<Code> {
  return { code, params: SAMPLE_VALUES[code] };
}

describe("rejection rule codes the wizard reads", () => {
  it("lists each code once, the same set as the sample table typed by every code", () => {
    expect([...REJECTION_RULE_CODES].toSorted()).toEqual(
      DESCRIBED_CODES.toSorted()
    );
  });

  it.each(REJECTION_RULE_CODES)(
    "has an English sentence on the server for %s",
    (code) => {
      expect(describeRejectionRule(sampleRule(code))).toMatch(/^\S[^\n]*\.$/);
    }
  );

  it.each(DESCRIBED_CODES)("reads %s off the build stream", (code) => {
    expect(isRejectionRuleCode(code)).toBe(true);
  });

  it.each([
    ["a code this build does not know", "made_up"],
    ["a key every object inherits", "toString"],
    ["an empty code", ""],
    ["a number", 3],
    ["no code at all", undefined],
  ])("refuses %s", (_label, value) => {
    expect(isRejectionRuleCode(value)).toBe(false);
  });
});
