import { describe, expect, it } from "vitest";
import { minimumBracket, restrictionFloor } from "./bracket-floor";

/**
 * The lowest bracket whose official rules admit what a deck list shows
 * (bracket text of 2026-12-14): Brackets 1–2 allow no Game Changers, Bracket 3
 * up to three with no permanent fast mana, Bracket 4 up to six of which three
 * may be permanent fast mana. Two-card combos start at Bracket 4, mass land
 * denial at Bracket 5.
 */
describe("minimumBracket", () => {
  it.each([
    { gameChangers: 0, permanentFastMana: 0, twoCardCombos: 0, floor: 1 },
    { gameChangers: 1, permanentFastMana: 0, twoCardCombos: 0, floor: 3 },
    { gameChangers: 3, permanentFastMana: 0, twoCardCombos: 0, floor: 3 },
    { gameChangers: 4, permanentFastMana: 0, twoCardCombos: 0, floor: 4 },
    { gameChangers: 6, permanentFastMana: 0, twoCardCombos: 0, floor: 4 },
    { gameChangers: 7, permanentFastMana: 0, twoCardCombos: 0, floor: 5 },
    { gameChangers: 1, permanentFastMana: 1, twoCardCombos: 0, floor: 4 },
    { gameChangers: 3, permanentFastMana: 3, twoCardCombos: 0, floor: 4 },
    { gameChangers: 4, permanentFastMana: 4, twoCardCombos: 0, floor: 5 },
    { gameChangers: 0, permanentFastMana: 0, twoCardCombos: 1, floor: 4 },
    { gameChangers: 7, permanentFastMana: 0, twoCardCombos: 1, floor: 5 },
  ])(
    "$gameChangers Game Changers ($permanentFastMana fast mana), $twoCardCombos combos → Bracket $floor",
    ({ floor, ...signals }) => {
      expect(minimumBracket(signals)).toBe(floor);
    }
  );
});

/** The floor one counted restriction sets on its own. */
describe("restrictionFloor", () => {
  it.each([
    { rule: "massLandDenial", count: 0, floor: 1 },
    { rule: "massLandDenial", count: 1, floor: 5 },
    { rule: "massLandDenial", count: 6, floor: 5 },
    { rule: "extraTurns", count: 0, floor: 1 },
    { rule: "extraTurns", count: 1, floor: 1 },
    { rule: "extraTurns", count: 9, floor: 1 },
  ] as const)(
    "$count $rule cards → Bracket $floor",
    ({ rule, count, floor }) => {
      expect(restrictionFloor(rule, count)).toBe(floor);
    }
  );
});
