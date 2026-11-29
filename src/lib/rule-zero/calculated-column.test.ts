/**
 * I-15 slice 2: the calculated bracket sits beside the declared speed and
 * never becomes a declared field.
 */
import { describe, expect, it } from "vitest";
import { parseSheetDraft, type RuleZeroSheetDraft } from "./sheet";
import { calculatedBracketColumn } from "./calculated-column";

const DECLARED: RuleZeroSheetDraft = {
  speed: "exhibition",
  winConditions: ["Combat damage"],
  combos: { present: false, note: "" },
  extraTurns: { present: false, note: "" },
  resourceDenial: { present: false, note: "" },
  proxyCount: 0,
  houseRules: "We play to turn 9.",
};

const ESTIMATED = calculatedBracketColumn({
  kind: "estimated",
  estimate: 4,
  methodVersion: 1,
  rulesVersionId: "wotc-brackets-2025-10-21",
});

describe("calculatedBracketColumn", () => {
  it("shows the estimate, its method version and the audit link, labelled calculated", () => {
    expect(ESTIMATED).toEqual({
      label: "calculated",
      auditHref: "#bracket-estimate",
      reading: {
        kind: "estimated",
        estimate: 4,
        methodVersion: 1,
        rulesVersionId: "wotc-brackets-2025-10-21",
      },
    });
  });

  it("names no estimate when the deck has not been checked", () => {
    expect(calculatedBracketColumn({ kind: "notChecked" })).toEqual({
      label: "calculated",
      auditHref: "#bracket-estimate",
      reading: { kind: "notChecked" },
    });
  });
});

describe("the declared draft beside the column", () => {
  it("does not accept a calculated bracket as a declared field", () => {
    const parsed = parseSheetDraft({
      ...DECLARED,
      calculatedEstimate: 4,
      label: "calculated",
    });
    expect(parsed).toEqual({ ok: true, draft: DECLARED });
  });
});
