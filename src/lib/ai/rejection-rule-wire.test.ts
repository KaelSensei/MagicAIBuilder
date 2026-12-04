/**
 * Reading a rejected build's rules off the untrusted build stream (I-02 slice 3): every rule the
 * server can send is read back as sent, and a rule with a value of the wrong kind is skipped.
 * The hook's own tests cover a rule with no code, an unknown code, and a long card name.
 */
import { describe, expect, it } from "vitest";
import type { RejectionRule } from "./rejection-rule-code";
import { readRejectionRule } from "./rejection-rule-wire";

/** One rule of each code, as the route sends it. */
const ONE_RULE_PER_CODE: readonly RejectionRule[] = [
  { code: "invalid_structure", params: {} },
  { code: "no_commander", params: {} },
  { code: "card_without_name", params: {} },
  { code: "invalid_quantity", params: { card: "Sol Ring" } },
  { code: "unknown_commander", params: { card: "Totally Real Commander" } },
  { code: "not_a_commander", params: { card: "Grizzly Bears" } },
  { code: "unknown_partner", params: { card: "Totally Real Partner" } },
  {
    code: "cannot_share_command_zone",
    params: {
      card: "Thrasios, Triton Hero",
      commander: "Talrand, Sky Summoner",
    },
  },
  { code: "banned", params: { card: "Leovold, Emissary of Trest" } },
  { code: "not_legal", params: { card: "Unsanctioned Legend" } },
  {
    code: "preview",
    params: { card: "Tidewater Admiral", releasesOn: "2027-02-05" },
  },
  { code: "too_many_cards", params: { count: 3 } },
];

describe("readRejectionRule", () => {
  it.each(ONE_RULE_PER_CODE)(
    "reads a $code rule as the route sent it",
    (rule) => {
      expect(readRejectionRule(JSON.parse(JSON.stringify(rule)))).toEqual(rule);
    }
  );

  it.each([
    [
      "a pair with no commander",
      {
        code: "cannot_share_command_zone",
        params: { card: "Thrasios, Triton Hero" },
      },
    ],
    [
      "a preview with no release day",
      { code: "preview", params: { card: "Tidewater Admiral" } },
    ],
    [
      "a preview released on no real day",
      {
        code: "preview",
        params: { card: "Tidewater Admiral", releasesOn: "2027-13-45" },
      },
    ],
    [
      "a preview released on a day the calendar lacks",
      {
        code: "preview",
        params: { card: "Tidewater Admiral", releasesOn: "2027-02-30" },
      },
    ],
    ["a card with an empty name", { code: "banned", params: { card: "" } }],
    ["a card with a blank name", { code: "banned", params: { card: "   " } }],
    ["no card too many", { code: "too_many_cards", params: { count: 0 } }],
    [
      "part of a card too many",
      { code: "too_many_cards", params: { count: 1.5 } },
    ],
    ["values that are not an object", { code: "banned", params: "Leovold" }],
    ["a rule that is not an object", "banned"],
  ])("skips %s", (_label, value) => {
    expect(readRejectionRule(value)).toBeNull();
  });
});
