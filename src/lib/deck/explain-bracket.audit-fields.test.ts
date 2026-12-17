/**
 * The fields of `explainBracket` the audit view reads (I-77 slice 2): the
 * source and date of the floors, the floors that set the estimate, the rule
 * ids behind every estimated count, the heuristic's reading as a bracket,
 * the inputs several terms read and the cards each term owes to the owner.
 *
 * Sociable at the deck-analysis boundary, like `explain-bracket.test.ts`:
 * the fixture decks go through `computeDeckStats` and `categorizeCard` as
 * they do in the builder. That file's tests stay as slice 1 wrote them.
 */
import { describe, expect, it } from "vitest";
import type {
  BracketAssessment,
  BracketTermKey,
} from "@/lib/deck/bracket-assessment";
import { explainBracket } from "@/lib/deck/explain-bracket";
import { computeDeckStats } from "@/lib/deck/stats";
import { assessed } from "@/lib/deck/testing/bracket-assessments";
import type { DeckCard } from "@/lib/deck/types";
import { aDeck } from "@/test/builders/deck";
import { aDeckCard } from "@/test/builders/card";
import {
  aBasicLand,
  aCoreList,
  aCreature,
  aDrawCard,
  aRampCard,
  aRemovalCard,
  aThirtyCardList,
  cards,
} from "@/lib/deck/testing/bracket-decks";

/** A vanilla creature the owner dragged into the ramp category. */
function aBearMovedToRamp(index: number): DeckCard {
  return { ...aCreature(index), id: `moved-bear-${index}`, category: "ramp" };
}

/** Explains a Commander deck of these cards, with no combo found. */
function explain(deckCards: readonly DeckCard[]): BracketAssessment {
  const deck = aDeck({ cards: [...deckCards] });
  const assessment = explainBracket({
    deck,
    stats: computeDeckStats(deck),
    comboData: { kind: "found", combos: [], fetchedAt: null },
  });
  if (assessment === null) throw new Error("a Commander deck is assessed");
  return assessment;
}

function termOf(assessment: BracketAssessment, key: BracketTermKey) {
  return assessment.heuristicPart.terms.find((term) => term.key === key);
}

describe("explainBracket — what the audit names beside each floor", () => {
  it("names Wizards' bracket text of 2026-12-14 as the source of every floor", () => {
    expect(explain(aCoreList()).rulesSource).toEqual({
      date: "2026-12-14",
      url: "https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026",
    });
  });

  it("dates the Game Changer count by Wizards' list of 2026-12-14, its last change (3.1, 3.3)", () => {
    expect(explain(aCoreList()).gameChangersSource).toEqual({
      date: "2026-12-14",
      url: "https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026",
    });
  });

  it("names the floors method version 2 lets set the estimate: all but extra turns", () => {
    expect(explain(aCoreList()).estimateFloors).toEqual([
      "gameChangers",
      "permanentFastMana",
      "twoCardCombos",
      "massLandDenial",
    ]);
  });
});

describe("explainBracket — the rules behind each estimated count", () => {
  it("names the Oracle-text rule ids of every estimated count", () => {
    expect(explain(aCoreList()).estimatedCountRules).toEqual({
      twoCardCombos: ["combos/twoCardInfinite"],
      massLandDenial: ["restrictions/massLandDenial"],
      extraTurns: ["restrictions/extraTurns"],
      ramp: ["categories/ramp"],
      draw: ["categories/draw"],
      removal: ["categories/removal"],
      boardWipes: ["categories/boardWipe"],
      winConditions: ["categories/winCondition"],
      fastWins: [
        "winSpeed/winTheGame",
        "winSpeed/storm",
        "winSpeed/infinite",
        "winSpeed/cheapColourless",
      ],
    });
  });

  it("gives every card a rule placed in a term a rule id its term's counts name", () => {
    const thassasOracle = aDeckCard({
      id: "thoracle",
      name: "Thassa's Oracle",
      cmc: 2,
      colorIdentity: ["U"],
      typeLine: "Creature — Merfolk Wizard",
      oracleText:
        "When Thassa's Oracle enters, look at the top X cards of your library. If X is greater than or equal to the number of cards in your library, you win the game.",
      category: "winCondition",
    });
    const assessment = explain([...aCoreList().slice(0, -1), thassasOracle]);
    const named = new Set(Object.values(assessment.estimatedCountRules).flat());

    const ruleIds = assessment.heuristicPart.terms.flatMap((term) =>
      term.cards.flatMap((card) => (card.by === "rule" ? [card.ruleId] : []))
    );

    expect(ruleIds).toContain("winSpeed/winTheGame");
    expect(ruleIds.filter((ruleId) => !named.has(ruleId))).toEqual([]);
  });
});

describe("explainBracket — the heuristic as the audit writes it", () => {
  it("reads the mean of the terms as a bracket: 1.6 reads 2", () => {
    const { heuristicPart } = explain(aCoreList());

    expect(heuristicPart.heuristic).toBeCloseTo(1.6);
    expect(heuristicPart.reading).toBe(2);
  });

  it("reads a mean of 1.4 as Bracket 1, rounding down as well as up", () => {
    // The Core list with four draw spells swapped for creatures: draw reads 1.
    const list = [
      ...cards(37, aBasicLand),
      ...cards(8, (i) => aRampCard(i)),
      ...cards(4, (i) => aDrawCard(i)),
      ...cards(6, (i) => aRemovalCard(i)),
      ...cards(44, (i) => aCreature(i)),
    ];
    const { heuristicPart } = explain(list);

    expect(heuristicPart.terms.map((term) => term.score)).toEqual([
      2, 1, 2, 1, 1,
    ]);
    expect(heuristicPart.reading).toBe(1);
  });

  it("reads a list under 60 cards for the record, though only its floors set the estimate", () => {
    const assessment = explain(aThirtyCardList());

    expect(assessment.heuristicPart.reading).toBe(3);
    expect(assessment.estimate).toBe(1);
  });

  it("names the inputs several terms read: the average mana value, read by ramp, win speed and itself", () => {
    expect(explain(aCoreList()).heuristicPart.sharedInputs).toEqual(["avgCmc"]);
  });

  it("counts the cards of each term the owner placed there", () => {
    const assessment = explain([...aCoreList(), ...cards(2, aBearMovedToRamp)]);

    expect(termOf(assessment, "ramp")?.placedByOwner).toBe(2);
    expect(termOf(assessment, "draw")?.placedByOwner).toBe(0);
  });
});

describe("explainBracket — the weights the audit names", () => {
  it("names the weight of a board wipe in the removal term, 1.5 spot removal spells", () => {
    expect(explain(aCoreList()).heuristicPart.boardWipeWeight).toBe(1.5);
  });
});

describe("explainBracket — a combo lookup that never ran", () => {
  it("leaves the two-card-combo floor not checked, says the lookup never ran, and marks the assessment incomplete (I-77 4.3)", () => {
    const assessment = assessed(aDeck({ cards: aCoreList().slice(37, 46) }), {
      kind: "notLookedUp",
    });

    expect(
      assessment.floors.find((row) => row.rule === "twoCardCombos")
    ).toEqual({
      status: "notChecked",
      rule: "twoCardCombos",
      reason: "comboLookupSkipped",
      ruleRef: "wotc-brackets-2026-12-14#twoCardCombos",
    });
    expect(assessment.comboSource).toEqual({ kind: "notLookedUp" });
    expect(assessment.complete).toBe(false);
  });
});
