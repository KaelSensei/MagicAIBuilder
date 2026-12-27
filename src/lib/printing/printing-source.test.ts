/** Solitary: the reasons a deck row can record for its printing (I-57 2.4). */
import { describe, expect, it } from "vitest";
import {
  forkedPrintingSource,
  PRINTING_SOURCES,
  printingSourceOf,
} from "./printing-source";

describe("printingSourceOf", () => {
  it.each(PRINTING_SOURCES)("reads %s as itself", (source) => {
    expect(printingSourceOf(source)).toBe(source);
  });

  it.each([undefined, null, "", "Explicit", 3, {}])(
    "reads %j, which no version of the app wrote, as legacy",
    (value) => {
      expect(printingSourceOf(value)).toBe("legacy");
    }
  );
});

describe("forkedPrintingSource", () => {
  it.each([
    ["explicit", "explicit"],
    ["source", "source"],
    ["legacy", "legacy"],
    // Facts of the author's account: another player neither owns that copy nor set that rule.
    ["pin", "source"],
    ["owned", "source"],
    ["rule", "source"],
    ["fallback", "source"],
  ])("copies %s as %s", (stored, copied) => {
    expect(forkedPrintingSource(stored)).toBe(copied);
  });
});
