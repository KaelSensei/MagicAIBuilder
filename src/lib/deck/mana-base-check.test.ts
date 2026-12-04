import { describe, expect, it } from "vitest";

import { addedRow, TREASURE_MAP } from "./fixtures/land-shape-cards";
import { aManaBaseDeck } from "./fixtures/mana-base-deck";
import { buildManaBaseCheck, type ManaBaseCheck } from "./mana-base-check";

/** The check of a Commander deck, or a failed test when the deck was not modelled. */
function commanderCheck(check: ManaBaseCheck) {
  if (check.kind !== "commander") throw new Error("not a Commander check");
  return check;
}

describe("buildManaBaseCheck (I-58 slice 3)", () => {
  it("models Commander only: another format gets no figure", () => {
    const check = buildManaBaseCheck({
      deck: aManaBaseDeck({ format: "modern" }),
      averageManaValue: 3.1,
    });

    expect(check).toEqual({ kind: "not-modelled", format: "modern" });
  });

  it("puts the deck's average and its cheap ramp and draw in Karsten's formula", () => {
    const { formula } = commanderCheck(
      buildManaBaseCheck({ deck: aManaBaseDeck(), averageManaValue: 3.1 })
    );

    expect(formula).toEqual({
      averageManaValue: 3.1,
      cheapRampAndDraw: {
        count: 6,
        names: [
          "Arcane Signet",
          "Brainstorm",
          "Llanowar Elves",
          "Mind Stone",
          "Rampant Growth",
          "Sol Ring",
        ],
      },
      // 31.42 + 3.13 × 3.1 − 0.28 × 6 = 39.443
      target: { kind: "known", lands: 39.44 },
    });
  });

  it("counts the 99's lands, and a spell that can be a land at its weight", () => {
    const { landCount } = commanderCheck(
      buildManaBaseCheck({ deck: aManaBaseDeck(), averageManaValue: 3.1 })
    );

    expect(landCount).toEqual({
      lands: 34,
      spellsThatCanBeLands: [
        {
          name: "Shatterskull Smashing // Shatterskull, the Hammer Pass",
          copies: 1,
          landShare: 0.38,
          rarity: "unknown",
        },
      ],
      total: 34.38,
    });
  });

  it("leaves a card that transforms into a land out of the land count", () => {
    const deck = aManaBaseDeck();
    const withTreasureMap = {
      ...deck,
      cards: [...deck.cards, addedRow(TREASURE_MAP, { id: "row-map" })],
    };

    const { landCount } = commanderCheck(
      buildManaBaseCheck({ deck: withTreasureMap, averageManaValue: 3.1 })
    );

    expect([landCount.lands, landCount.total]).toEqual([34, 34.38]);
    expect(landCount.spellsThatCanBeLands.map((line) => line.name)).toEqual([
      "Shatterskull Smashing // Shatterskull, the Hammer Pass",
    ]);
  });

  it("adds up the copies of one card held in two rows", () => {
    const deck = aManaBaseDeck();
    const shatterskull = deck.cards.find(
      (card) => card.id === "row-shatterskull"
    );
    if (!shatterskull) throw new Error("the fixture lost Shatterskull");
    const twoRows = {
      ...deck,
      cards: [...deck.cards, { ...shatterskull, id: "row-second-printing" }],
    };

    const { landCount } = commanderCheck(
      buildManaBaseCheck({ deck: twoRows, averageManaValue: 3.1 })
    );

    expect(landCount.spellsThatCanBeLands).toEqual([
      expect.objectContaining({ copies: 2 }),
    ]);
    expect(landCount.total).toBe(34.76);
  });

  it("gives Karsten's rule of thumb from the rocks besides Sol Ring and the cheap cantrips and dorks, and The Command Zone's 38", () => {
    const { references } = commanderCheck(
      buildManaBaseCheck({ deck: aManaBaseDeck(), averageManaValue: 3.1 })
    );

    expect(references).toEqual([
      {
        source: "karsten-rule-of-thumb",
        inputs: { additionalManaRocks: 2, cheapCantripsAndDorks: 2 },
        lands: { kind: "known", fewest: 41, most: 42 },
        differsFromFormula: false,
      },
      {
        source: "command-zone-template",
        lands: 38,
        differsFromFormula: false,
      },
    ]);
  });

  it("says when The Command Zone's 38 lies more than two lands below the formula", () => {
    // 31.42 + 3.13 × 4 − 0.28 × 6 = 42.26: 4.26 above 38, 0.26 above 41–42
    const { references } = commanderCheck(
      buildManaBaseCheck({ deck: aManaBaseDeck(), averageManaValue: 4 })
    );

    expect(references.map((line) => line.differsFromFormula)).toEqual([
      false,
      true,
    ]);
  });

  it("says when the rule of thumb lies more than two lands above the formula, and not when a reference is exactly two away", () => {
    // 31.42 + 3.13 × 2 − 0.28 × 6 = 36.00: 5 below 41–42, exactly 2 below 38
    const { references } = commanderCheck(
      buildManaBaseCheck({ deck: aManaBaseDeck(), averageManaValue: 2 })
    );

    expect(references.map((line) => line.differsFromFormula)).toEqual([
      true,
      false,
    ]);
  });

  it("compares no reference when the formula has no answer", () => {
    const check = commanderCheck(
      buildManaBaseCheck({
        deck: aManaBaseDeck(),
        averageManaValue: Number.NaN,
      })
    );

    expect(check.formula.target).toEqual({
      kind: "unknown",
      reason: "not-a-mana-value",
    });
    expect(check.references.map((line) => line.differsFromFormula)).toEqual([
      false,
      false,
    ]);
  });

  it("quotes Karsten's cEDH caveat at Bracket 5 and still runs the formula", () => {
    const check = commanderCheck(
      buildManaBaseCheck({
        deck: aManaBaseDeck({ targetBracket: 5 }),
        averageManaValue: 3.1,
      })
    );

    expect(check.cedhCaveat).toBe(true);
    expect(check.formula.target).toEqual({ kind: "known", lands: 39.44 });
  });

  it("carries no cEDH caveat below Bracket 5", () => {
    const check = commanderCheck(
      buildManaBaseCheck({
        deck: aManaBaseDeck({ targetBracket: 4 }),
        averageManaValue: 3.1,
      })
    );

    expect(check.cedhCaveat).toBe(false);
  });
});
