// @vitest-environment node
/**
 * The weekly check of the Secret Lair and The List codes (I-57 requirement 1.5).
 *
 * The sets are recorded from https://api.scryfall.com/sets on 2026-12-27: every
 * one of a checked name, and neighbours whose names come close.
 */
import { describe, expect, it } from "vitest";
import { setCodeReport, type NamedSet } from "./set-code-check";

const RECORDED_SETS: readonly NamedSet[] = [
  { code: "pssc", name: "Secret Lair Showcase Planes" },
  { code: "slp", name: "Secret Lair Promo" },
  { code: "slc", name: "Secret Lair Countdown" },
  { code: "ulst", name: "The List (Unfinity Foil Edition)" },
  { code: "plst", name: "The List" },
  { code: "slu", name: "Secret Lair: Ultimate Edition" },
  { code: "sld", name: "Secret Lair Drop" },
  { code: "fdc", name: "Foundations Commander" },
  { code: "ltr", name: "The Lord of the Rings: Tales of Middle-earth" },
];

describe("the report on the set code lists", () => {
  it("finds nothing to change in Scryfall's sets of 2026-12-27", () => {
    expect(setCodeReport(RECORDED_SETS)).toEqual([]);
  });

  it("names a new Secret Lair or The List set, and the list it belongs to", () => {
    const report = setCodeReport([
      ...RECORDED_SETS,
      { code: "sl2", name: "Secret Lair Encore" },
      { code: "pls2", name: "The List: Second Edition" },
    ]);

    expect(report).toEqual([
      'SECRET_LAIR_SET_CODES misses "sl2" (Secret Lair Encore)',
      'THE_LIST_SET_CODES misses "pls2" (The List: Second Edition)',
    ]);
  });

  it("names a code Scryfall no longer lists", () => {
    const report = setCodeReport(
      RECORDED_SETS.filter(({ code }) => code !== "slu")
    );

    expect(report).toEqual([
      'SECRET_LAIR_SET_CODES holds "slu", which Scryfall does not list',
    ]);
  });

  it("takes only a name that begins with the words, whatever its capitals", () => {
    const report = setCodeReport([
      ...RECORDED_SETS,
      { code: "xxx", name: "Beyond the List" },
      { code: "yyy", name: "The Listeners" },
      { code: "sl3", name: "SECRET LAIR encore" },
    ]);

    expect(report).toEqual([
      'SECRET_LAIR_SET_CODES misses "sl3" (SECRET LAIR encore)',
    ]);
  });
});
