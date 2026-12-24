/** Scryfall's `restricted` means something else in each format (I-42 requirement 2.1). */
import { describe, expect, it } from "vitest";
import { ALL_FORMATS } from "./formats";
import {
  commandZoneSearch,
  formatStanding,
  isLegalInMainDeck,
} from "./format-standing";

describe("formatStanding", () => {
  it.each(ALL_FORMATS.map((format) => [format] as const))(
    "gives restricted one meaning in %s",
    (format) => {
      const expected = format === "duel" ? "notAsCommander" : "oneCopy";

      expect(formatStanding(format, { [format]: "restricted" })).toBe(expected);
    }
  );

  it.each([
    ["legal", "legal"],
    ["banned", "banned"],
    ["not_legal", "notLegal"],
    ["something new", "unknown"],
  ] as const)("reads %s as %s", (value, standing) => {
    expect(formatStanding("duel", { duel: value })).toBe(standing);
  });

  it("reads the deck's own format and knows nothing without data", () => {
    expect(formatStanding("brawl", { commander: "legal" })).toBe("unknown");
    expect(formatStanding("duel", undefined)).toBe("unknown");
  });
});

describe("isLegalInMainDeck", () => {
  it.each([
    ["duel", "legal", true],
    ["duel", "restricted", true],
    ["vintage", "restricted", true],
    ["duel", "banned", false],
    ["duel", "not_legal", false],
    ["duel", undefined, null],
  ] as const)("in %s, %s gives %s", (format, value, legal) => {
    expect(isLegalInMainDeck(formatStanding(format, { [format]: value }))).toBe(
      legal
    );
  });
});

describe("commandZoneSearch", () => {
  // https://api.scryfall.com/cards/search?q=is:commander legal:duel still returns the 26
  // `restricted:duel` cards (read 2026-12-24), so the filter must name them.
  it("leaves out the cards banned as commander where the format has some", () => {
    expect(commandZoneSearch("duel", "is:commander")).toBe(
      "is:commander legal:duel -restricted:duel"
    );
  });

  it.each(["commander", "brawl", "oathbreaker", "vintage"] as const)(
    "adds nothing in %s",
    (format) => {
      expect(commandZoneSearch(format, "is:commander")).toBe("is:commander");
    }
  );
});
