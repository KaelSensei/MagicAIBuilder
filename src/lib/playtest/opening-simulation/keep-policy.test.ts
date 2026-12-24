/**
 * The simulation's one mulligan policy (I-21 requirements 3.1 and 3.4): keep 2 to 5 lands, put
 * back lands above three and then the most expensive spells, and go no lower than five cards.
 */
import { describe, expect, it } from "vitest";
import type { PipColor } from "@/lib/deck/mana-alignment";
import { handAfterBottoming, keepsHand } from "./keep-policy";
import type { SimulatedCard } from "./simulated-library";

const land = (...colours: readonly PipColor[]): SimulatedCard => ({
  kind: "land",
  colours,
});
const spell = (manaValue: number): SimulatedCard => ({
  kind: "spell",
  manaValue,
});

/** A hand of seven with that many lands. */
function sevenWith(lands: number): readonly SimulatedCard[] {
  return Array.from({ length: 7 }, (_, index) =>
    index < lands ? land("G") : spell(3)
  );
}

describe("keepsHand", () => {
  it.each([
    [0, false],
    [1, false],
    [2, true],
    [3, true],
    [5, true],
    [6, false],
    [7, false],
  ])("a seven with %i lands: kept %s", (lands, kept) => {
    expect(keepsHand(sevenWith(lands))).toBe(kept);
  });

  it("keeps five cards whatever they hold", () => {
    expect(keepsHand(sevenWith(0).slice(0, 5))).toBe(true);
    expect(keepsHand(sevenWith(0).slice(0, 6))).toBe(false);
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
