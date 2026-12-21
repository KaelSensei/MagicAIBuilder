/**
 * The cards a player says are not needed on curve: none of them drives a colour's target, and the
 * next card does (I-58 requirement 3.3). The golden values are Karsten's 99-card column, Source
 * [3] of the I-58 spec, read through TCGplayer's content API on 2026-12-06.
 */
import { describe, expect, it } from "vitest";

import { aDeckCard } from "@/test/builders/card";

import {
  buildColourSourceTargets,
  type ColourDemand,
} from "./colour-source-targets";
import type { DeckCard } from "./types";

/** A main-deck row with a name and a mana cost, the fields the targets read. */
function aSpell(name: string, manaCost: string): DeckCard {
  return aDeckCard({ id: `row-${name}`, name, manaCost });
}

const WRATH = aSpell("Wrath of God", "{2}{W}{W}");
const SWORDS = aSpell("Swords to Plowshares", "{W}");
const COUNTERSPELL = aSpell("Counterspell", "{U}{U}");
const BRAINSTORM = aSpell("Brainstorm", "{U}");
const ABSORB = aSpell("Absorb", "{1}{W}{U}{U}");
const ANGEL_OF_MERCY = aSpell("Angel of Mercy", "{4}{W}");
const MULLDRIFTER = aSpell("Mulldrifter", "{4}{U}");
const RAFF = aSpell("Raff Capashen, Ship's Mage", "{2}{W}{U}");

/** The colours of a 99 once the player skipped the named cards. */
function coloursWithout(
  notOnCurve: readonly string[],
  library: readonly DeckCard[],
  commanders: readonly DeckCard[] = []
): readonly ColourDemand[] {
  return buildColourSourceTargets({
    commanders,
    library,
    notOnCurve: new Set(notOnCurve),
  }).colours;
}

/** Each colour with its target and its driver, or no target. */
function driversOf(colours: readonly ColourDemand[]) {
  return colours.map(({ colour, target }) => [
    colour,
    target?.sources ?? "no target",
    target?.driver.name ?? "no driver",
  ]);
}

describe("buildColourSourceTargets: cards not needed on curve (I-58 requirement 3.3)", () => {
  it("names the next driver once the player skips the first one", () => {
    const library = [WRATH, SWORDS, COUNTERSPELL];

    expect(driversOf(coloursWithout([], library))).toEqual([
      ["W", 26, "Wrath of God"],
      ["U", 30, "Counterspell"],
    ]);
    expect(driversOf(coloursWithout(["Wrath of God"], library))).toEqual([
      ["W", 19, "Swords to Plowshares"],
      ["U", 30, "Counterspell"],
    ]);
  });

  it("keeps a skipped card in the demand table, at its own place", () => {
    const [before] = coloursWithout([], [WRATH, SWORDS]);
    const [after] = coloursWithout(["Wrath of God"], [WRATH, SWORDS]);

    expect(after?.demand).toEqual(before?.demand);
    expect(after?.spells).toBe(2);
    expect(after?.skipped).toEqual(["Wrath of God"]);
    expect(before?.skipped).toEqual([]);
  });

  it("skips a gold card in each of its colours", () => {
    const colours = coloursWithout(["Absorb"], [ABSORB, SWORDS, BRAINSTORM]);

    expect(driversOf(colours)).toEqual([
      ["W", 19, "Swords to Plowshares"],
      ["U", 19, "Brainstorm"],
    ]);
    expect(colours.map(({ skipped }) => skipped)).toEqual([
      ["Absorb"],
      ["Absorb"],
    ]);
  });

  it("skips both halves of a split card", () => {
    const fireAndIce = aSpell("Fire // Ice", "{1}{R} // {1}{U}");

    expect(
      driversOf(coloursWithout(["Fire // Ice"], [fireAndIce, MULLDRIFTER]))
    ).toEqual([
      ["U", 15, "Mulldrifter"],
      ["R", "no target", "no driver"],
    ]);
  });

  it("lets the player skip the commander too", () => {
    const library = [ANGEL_OF_MERCY, MULLDRIFTER];

    expect(driversOf(coloursWithout([], library, [RAFF]))).toEqual([
      ["W", 17, "Raff Capashen, Ship's Mage"],
      ["U", 17, "Raff Capashen, Ship's Mage"],
    ]);
    expect(driversOf(coloursWithout([RAFF.name], library, [RAFF]))).toEqual([
      ["W", 15, "Angel of Mercy"],
      ["U", 15, "Mulldrifter"],
    ]);
  });

  it("leaves a colour without a target when the player skipped every card that could set it", () => {
    const [white] = coloursWithout(
      ["Swords to Plowshares", "Wrath of God"],
      [SWORDS, WRATH]
    );

    expect(white?.target).toBeNull();
    expect(white?.spells).toBe(2);
    // The most demanding first, the order of the demand table
    expect(white?.skipped).toEqual(["Wrath of God", "Swords to Plowshares"]);
  });

  it("ignores a skipped card that is no longer in the deck", () => {
    const [white] = coloursWithout(["Wrath of God"], [SWORDS]);

    expect(white?.target?.driver.name).toBe("Swords to Plowshares");
    expect(white?.skipped).toEqual([]);
  });
});
