/**
 * The simulation's named mulligan policies (I-21 requirements 3.1, 3.4 and 3.5): which hands each
 * one keeps, and what every one of them puts back: lands above three, then the most expensive
 * spells.
 */
import { describe, expect, it } from "vitest";
import type { PipColor } from "@/lib/deck/mana-alignment";
import {
  handAfterBottoming,
  keepsHand,
  keptLandCounts,
  policiesFor,
} from "./keep-policy";
import type { SimulatedCard } from "./simulated-library";

const land = (...colours: readonly PipColor[]): SimulatedCard => ({
  kind: "land",
  colours,
});
const spell = (manaValue: number): SimulatedCard => ({
  kind: "spell",
  manaValue,
  isCheapRamp: false,
});
const RAMP: SimulatedCard = { kind: "spell", manaValue: 2, isCheapRamp: true };

/** The first hand of a multiplayer game, whose first mulligan is free (CR 103.5c). */
const FIRST = { mulliganCount: 0, firstMulliganFree: true } as const;
const FREE = { mulliganCount: 1, firstMulliganFree: true } as const;
const SIX = { mulliganCount: 2, firstMulliganFree: true } as const;
const DUEL_FIRST = { mulliganCount: 0, firstMulliganFree: false } as const;

/** A hand of seven with that many lands. */
function sevenWith(lands: number): readonly SimulatedCard[] {
  return Array.from({ length: 7 }, (_, index) =>
    index < lands ? land("G") : spell(3)
  );
}

/** A hand of a size with that many lands and that much cheap ramp, the rest being spells. */
function handOf(
  size: number,
  lands: number,
  ramp = 0
): readonly SimulatedCard[] {
  return Array.from({ length: size }, (_, index) => {
    if (index < lands) return land("G");
    return index < lands + ramp ? RAMP : spell(3);
  });
}

describe("policiesFor", () => {
  it("offers the bracket rules in Commander, the one format the guide models", () => {
    expect(policiesFor("commander")).toEqual(["lands", 1, 2, 3, 4, 5]);
    expect(policiesFor("duel")).toEqual(["lands"]);
    expect(policiesFor("modern")).toEqual(["lands"]);
  });
});

describe('keepsHand by "2 to 5 lands"', () => {
  it.each([
    [0, false],
    [1, false],
    [2, true],
    [3, true],
    [5, true],
    [6, false],
    [7, false],
  ])("a seven with %i lands: kept %s", (lands, kept) => {
    expect(keepsHand("lands", sevenWith(lands), FIRST)).toBe(kept);
  });

  it("looks at nothing but lands", () => {
    expect(keepsHand("lands", handOf(7, 1, 3), FIRST)).toBe(false);
  });

  it("keeps five cards whatever they hold", () => {
    expect(keepsHand("lands", sevenWith(0).slice(0, 5), FIRST)).toBe(true);
    expect(keepsHand("lands", sevenWith(0).slice(0, 6), FIRST)).toBe(false);
  });
});

describe("keepsHand by a bracket's rule", () => {
  // The margins are those of the guide's "By bracket" table.
  it.each([
    { bracket: 1, lands: 3, ramp: 0, on: FIRST, kept: true, margin: "+0.2" },
    { bracket: 2, lands: 3, ramp: 0, on: FIRST, kept: false, margin: "-0.9" },
    { bracket: 2, lands: 3, ramp: 0, on: FREE, kept: true, margin: "+6.1" },
    { bracket: 3, lands: 4, ramp: 0, on: FREE, kept: true, margin: "+0.0" },
    { bracket: 3, lands: 1, ramp: 2, on: FIRST, kept: true, margin: "+2.4" },
    { bracket: 5, lands: 2, ramp: 1, on: FIRST, kept: false, margin: "-1.4" },
    { bracket: 5, lands: 2, ramp: 1, on: FREE, kept: true, margin: "+8.7" },
    {
      bracket: 2,
      lands: 3,
      ramp: 0,
      on: DUEL_FIRST,
      kept: true,
      margin: "+6.1",
    },
  ] as const)(
    "bracket $bracket, $lands lands and $ramp cheap ramp at $margin %: kept $kept",
    ({ bracket, lands, ramp, on, kept }) => {
      expect(keepsHand(bracket, handOf(7, lands, ramp), on)).toBe(kept);
    }
  );

  it("counts three pieces of cheap ramp like two, as the guide does", () => {
    expect(keepsHand(3, handOf(7, 1, 3), FIRST)).toBe(true);
  });

  it("follows what the guide states for every deck where the bracket has no figure", () => {
    // Bracket 1 has no figure for no land and two ramp: "Zero lands: mulligan."
    expect(keepsHand(1, handOf(7, 0, 2), FIRST)).toBe(false);
  });

  it.each([
    [1, false],
    [2, true],
    [4, true],
    [5, false],
  ])("keeps six cards with 2 to 4 lands: %i lands, kept %s", (lands, kept) => {
    expect(keepsHand(3, handOf(6, lands), SIX)).toBe(kept);
  });

  it("keeps a seven the guide says nothing about with 2 to 4 lands", () => {
    // Bracket 1: no figure for four lands with two ramp, nor for five lands with one.
    expect(keepsHand(1, handOf(7, 4, 2), FIRST)).toBe(true);
    expect(keepsHand(1, handOf(7, 5, 1), FIRST)).toBe(false);
    expect(keepsHand(1, handOf(7, 6), FIRST)).toBe(false);
  });

  it("keeps five cards whatever they hold", () => {
    expect(
      keepsHand(5, handOf(5, 0), { mulliganCount: 3, firstMulliganFree: true })
    ).toBe(true);
  });
});

describe("keptLandCounts", () => {
  it("lists the land counts a first seven is kept with, for its cheap ramp", () => {
    expect(keptLandCounts(3, 0, FIRST)).toEqual([]);
    expect(keptLandCounts(3, 1, FIRST)).toEqual([2, 3, 4]);
    expect(keptLandCounts(3, 2, FIRST)).toEqual([1, 2, 3, 4]);
  });

  it("is more lenient after the free mulligan", () => {
    expect(keptLandCounts(3, 0, FREE)).toEqual([3, 4]);
    expect(keptLandCounts(3, 1, FREE)).toEqual([2, 3, 4, 5]);
  });

  it("never lists more lands than fit beside the ramp", () => {
    expect(keptLandCounts("lands", 2, FIRST)).toEqual([2, 3, 4, 5]);
    expect(keptLandCounts("lands", 3, FIRST)).toEqual([2, 3, 4]);
  });
});

describe("handAfterBottoming", () => {
  it("keeps all seven when nothing goes to the bottom", () => {
    const seven = sevenWith(4);
    expect(handAfterBottoming(seven, 7)).toEqual(seven);
  });

  it("puts back the most expensive spell when the hand holds three lands", () => {
    const hand = handAfterBottoming(
      [land("G"), spell(2), spell(6), land("G"), spell(4), land("G"), spell(1)],
      6
    );
    expect(hand).toHaveLength(6);
    expect(hand).not.toContainEqual(spell(6));
  });

  it("puts back a land above three first, the one that makes the fewest colours", () => {
    const hand = handAfterBottoming(
      [
        land("G", "U"),
        land("G"),
        land(),
        land("U"),
        spell(7),
        spell(1),
        spell(2),
      ],
      6
    );
    expect(hand).toHaveLength(6);
    expect(hand).not.toContainEqual(land());
    expect(hand).toContainEqual(spell(7));
  });

  it("puts back a land above three, then a spell", () => {
    const hand = handAfterBottoming(
      [
        land("G"),
        land("G"),
        land("G"),
        land("G"),
        spell(5),
        spell(1),
        spell(2),
      ],
      5
    );
    expect(hand.filter((card) => card.kind === "land")).toHaveLength(3);
    expect(hand).not.toContainEqual(spell(5));
    expect(hand).toHaveLength(5);
  });

  it("puts back two lands from a hand of five", () => {
    const hand = handAfterBottoming(sevenWith(5), 5);
    expect(hand.filter((card) => card.kind === "land")).toHaveLength(3);
  });

  it("keeps lands above three once the spells run out, each of them once", () => {
    const hand = handAfterBottoming(
      [
        land("W", "U"),
        land("U", "B"),
        land("B", "R"),
        land("G"),
        land("R"),
        land(),
        spell(4),
      ],
      6
    );
    expect(hand).toEqual([
      land("W", "U"),
      land("U", "B"),
      land("B", "R"),
      spell(4),
      land("G"),
      land("R"),
    ]);
  });
});
