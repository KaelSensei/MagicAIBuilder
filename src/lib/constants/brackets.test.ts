import { describe, it, expect } from "vitest";
import {
  BRACKET_DEFINITIONS,
  BRACKET_LEVELS,
  parseBracketLevel,
  type BracketDefinition,
  type BracketLevel,
  PERMANENT_FAST_MANA,
} from "@/lib/constants/brackets";
import { GAME_CHANGER_CATEGORIES } from "@/modules/format-rules";

/**
 * The official Commander Brackets table: Wizards' bracket text of 2026-12-14.
 * https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026
 */
type OfficialRow = Pick<
  BracketDefinition,
  | "maxGameChangers"
  | "maxPermanentFastMana"
  | "massLandDenial"
  | "extraTurns"
  | "twoCardCombos"
>;

const OFFICIAL_TABLE: Readonly<Record<BracketLevel, OfficialRow>> = {
  1: {
    maxGameChangers: 0,
    maxPermanentFastMana: 0,
    massLandDenial: "none",
    extraTurns: "noMultiple",
    twoCardCombos: "none",
  },
  2: {
    maxGameChangers: 0,
    maxPermanentFastMana: 0,
    massLandDenial: "none",
    extraTurns: "noMultiple",
    twoCardCombos: "none",
  },
  3: {
    maxGameChangers: 3,
    maxPermanentFastMana: 0,
    massLandDenial: "none",
    extraTurns: "noMultiple",
    twoCardCombos: "none",
  },
  4: {
    maxGameChangers: 6,
    maxPermanentFastMana: 3,
    massLandDenial: "none",
    extraTurns: "unrestricted",
    twoCardCombos: "unrestricted",
  },
  5: {
    maxGameChangers: Infinity,
    maxPermanentFastMana: Infinity,
    massLandDenial: "unrestricted",
    extraTurns: "unrestricted",
    twoCardCombos: "unrestricted",
  },
};

const OFFICIAL_COLUMNS = [
  "maxGameChangers",
  "maxPermanentFastMana",
  "massLandDenial",
  "extraTurns",
  "twoCardCombos",
] as const satisfies readonly (keyof OfficialRow)[];

const OFFICIAL_CELLS = BRACKET_LEVELS.flatMap((level) =>
  OFFICIAL_COLUMNS.map((column) => ({
    level,
    column,
    expected: OFFICIAL_TABLE[level][column],
  }))
);

describe("BRACKET_DEFINITIONS", () => {
  it("covers the five official brackets, in order", () => {
    expect(BRACKET_LEVELS).toEqual([1, 2, 3, 4, 5]);
    expect(Object.keys(BRACKET_DEFINITIONS)).toEqual(["1", "2", "3", "4", "5"]);
    for (const level of BRACKET_LEVELS) {
      expect(BRACKET_DEFINITIONS[level].level).toBe(level);
    }
  });

  it.each(OFFICIAL_CELLS)(
    "bracket $level: $column matches the official table",
    ({ level, column, expected }) => {
      expect(BRACKET_DEFINITIONS[level][column]).toEqual(expected);
    }
  );

  // Wizards removed the tutor restriction on 2025-10-21 and relies on the Game
  // Changers list to catch the most efficient tutors.
  it.each(BRACKET_LEVELS)(
    "bracket %i carries no tutor restriction",
    (level) => {
      expect(BRACKET_DEFINITIONS[level]).not.toHaveProperty("allowsTutors");
    }
  );

  it.each(BRACKET_LEVELS)("bracket %i has its own colour", (level) => {
    const { color } = BRACKET_DEFINITIONS[level];
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("PERMANENT_FAST_MANA", () => {
  it("is the Permanent Fast Mana category of the Game Changers list", () => {
    const category = GAME_CHANGER_CATEGORIES.find(
      ({ id }) => id === "permanentFastMana"
    );
    expect([...PERMANENT_FAST_MANA]).toEqual(category?.cards);
  });
});

describe("parseBracketLevel", () => {
  it.each([
    { value: 1, expected: 1 },
    { value: 4, expected: 4 },
    { value: 5, expected: 5 },
    { value: 0, expected: null },
    { value: 6, expected: null },
    { value: 2.5, expected: null },
    { value: null, expected: null },
    { value: undefined, expected: null },
  ])("reads $value as $expected", ({ value, expected }) => {
    expect(parseBracketLevel(value)).toBe(expected);
  });
});
