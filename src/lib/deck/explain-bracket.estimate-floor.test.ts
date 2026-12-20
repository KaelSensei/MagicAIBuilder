/**
 * The floor the bracket estimate reads, and the floor rows the audit shows,
 * come from one place: the checked rows `estimateFloors` names (I-77 1.3,
 * review S7). A rule added to the method's floors moves the estimate by
 * itself, and a rule shown for the record never does.
 */
import { describe, expect, it } from "vitest";
import type {
  BracketLevel,
  BracketRestriction,
} from "@/lib/constants/brackets";
import type { BracketFloorRow } from "@/lib/deck/bracket-assessment";
import { estimateFloorOf } from "@/lib/deck/explain-bracket";
import { assessed } from "@/lib/deck/testing/bracket-assessments";
import {
  aCoreListWithOneGameChanger,
  aTwoCardInfinite,
  armageddon,
} from "@/lib/deck/testing/bracket-decks";
import { aDeck } from "@/test/builders/deck";

/** A checked floor row that sets `floor`; the counts do not matter here. */
function aCheckedRow(
  rule: BracketRestriction,
  floor: BracketLevel
): BracketFloorRow {
  const row = {
    status: "checked",
    count: 1,
    certainty: "estimated",
    floor,
    ruleRef: `test#${rule}`,
  } as const;
  return rule === "twoCardCombos"
    ? { ...row, rule, combos: [] }
    : { ...row, rule, cards: [] };
}

const ROWS: readonly BracketFloorRow[] = [
  aCheckedRow("gameChangers", 1),
  aCheckedRow("twoCardCombos", 3),
  aCheckedRow("massLandDenial", 4),
];

describe("estimateFloorOf", () => {
  it("reads the highest floor among the rows the method lets set the estimate", () => {
    expect(estimateFloorOf(ROWS, ["gameChangers", "twoCardCombos"])).toBe(3);
  });

  it("raises the estimate's floor once the method lets a shown rule set it", () => {
    expect(
      estimateFloorOf(ROWS, ["gameChangers", "twoCardCombos", "massLandDenial"])
    ).toBe(4);
  });

  it("leaves a rule it could not check out of the floor, and reads Bracket 1 when no row sets one", () => {
    const comboNotChecked: BracketFloorRow = {
      status: "notChecked",
      rule: "twoCardCombos",
      reason: "comboLookupPending",
      ruleRef: "test#twoCardCombos",
    };

    expect(estimateFloorOf([comboNotChecked], ["twoCardCombos"])).toBe(1);
    expect(estimateFloorOf([], ["gameChangers"])).toBe(1);
  });
});

describe("explainBracket — the floor it prints is the floor it reads", () => {
  it("sets the assessment's floor from its own floor rows, mass land denial included (method version 2)", () => {
    const list = [...aCoreListWithOneGameChanger(), armageddon()];
    const [first, second] = list.slice(37, 39).map((card) => card.name);
    const assessment = assessed(aDeck({ cards: list }), {
      kind: "found",
      combos: [aTwoCardInfinite(first, second)],
      fetchedAt: null,
    });

    expect(
      assessment.floors.find((row) => row.rule === "massLandDenial")
    ).toMatchObject({ floor: 5 });
    expect(assessment.floor).toBe(
      estimateFloorOf(assessment.floors, assessment.estimateFloors)
    );
    expect(assessment.floor).toBe(5);
  });
});
