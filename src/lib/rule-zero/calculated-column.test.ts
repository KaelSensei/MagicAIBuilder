/**
 * I-15 slice 2: the calculated bracket sits beside the declared speed and
 * never becomes a declared field.
 *
 * The column is built from `explainBracket`'s real output, so it reads the
 * estimate the "To reach Bracket N" list shows.
 */
import { describe, expect, it } from "vitest";
import { BRACKET_RULES_VERSION } from "@/lib/constants/brackets";
import { explainBracket, type ComboData } from "@/lib/deck/explain-bracket";
import { computeDeckStats } from "@/lib/deck/stats";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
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

/** Two Game Changers: Bracket 3 at least, by the Game Changer floor (I-77 2.1). */
const TWO_GAME_CHANGERS = ["Rhystic Study", "Smothering Tithe"].map((name) =>
  aDeckCard({ id: name, name, cmc: 3, isGameChanger: true })
);

/** The combo lookup answered and found no combo. */
const NO_COMBO: ComboData = { kind: "found", combos: [], fetchedAt: null };

/** The calculated column of `deck`, read through the real assessment. */
function columnOf(deck: Deck, comboData: ComboData) {
  return calculatedBracketColumn(
    explainBracket({ deck, stats: computeDeckStats(deck), comboData })
  );
}

describe("calculatedBracketColumn", () => {
  it("shows the estimate, its method version and the audit link, labelled calculated", () => {
    expect(columnOf(aDeck({ cards: TWO_GAME_CHANGERS }), NO_COMBO)).toEqual({
      label: "calculated",
      auditHref: "#bracket-estimate",
      reading: {
        estimate: 3,
        methodVersion: 1,
        rulesVersionId: BRACKET_RULES_VERSION,
        complete: true,
      },
    });
  });

  it.each([
    ["has not answered", { kind: "pending" }, "comboLookupPending"],
    ["failed", { kind: "unavailable" }, "comboDataUnavailable"],
    [
      "never ran (under ten names)",
      { kind: "notLookedUp" },
      "comboLookupSkipped",
    ],
  ] as const)(
    "marks the estimate incomplete while the combo lookup %s (I-77 4.3)",
    (_state, comboData, reason) => {
      expect(
        columnOf(aDeck({ cards: TWO_GAME_CHANGERS }), comboData)?.reading
      ).toEqual({
        estimate: 3,
        methodVersion: 1,
        rulesVersionId: BRACKET_RULES_VERSION,
        complete: false,
        reason,
      });
    }
  );

  it("has no column for a format without bracket scoring", () => {
    expect(
      columnOf(aDeck({ format: "modern", cards: TWO_GAME_CHANGERS }), NO_COMBO)
    ).toBeUndefined();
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
