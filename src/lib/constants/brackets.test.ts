import { readFileSync } from "node:fs";
import { join } from "node:path";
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

const GLOBALS_CSS = readFileSync(
  join(process.cwd(), "src", "styles", "globals.css"),
  "utf8"
);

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

  it.each(BRACKET_LEVELS)(
    "bracket %i has its own colour, a theme token that reads in both themes",
    (level) => {
      expect(BRACKET_DEFINITIONS[level].color).toBe(`var(--bracket-${level})`);
    }
  );

  // `src/styles/contrast.test.ts` holds each status tone to 4.5:1.
  it("gives each bracket a status tone no other bracket has", () => {
    const tones = BRACKET_LEVELS.map(
      (level) =>
        new RegExp(String.raw`--bracket-${level}: (var\(--tone-[a-z]+\));`).exec(
          GLOBALS_CSS
        )?.[1]
    );

    expect(tones).not.toContain(undefined);
    expect(new Set(tones).size).toBe(BRACKET_LEVELS.length);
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
