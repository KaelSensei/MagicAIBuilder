/**
 * The printing a file's row or a site's card names, read from untrusted values, and the text a
 * decklist line writes it in (I-62 requirement 6.1).
 *
 * Solitary: both functions are pure. The parser that reads the text back is covered in
 * `import-printing.test.ts`.
 */
import { describe, expect, it } from "vitest";
import { printingText, sourcePrinting, splitPrinting } from "./line-printing";

const ID = "a73297d2-580c-4174-a427-265f6916d09f";

describe("sourcePrinting", () => {
  it("takes the Scryfall id before the set and number", () => {
    expect(
      sourcePrinting({
        scryfallId: ID,
        setCode: "trc",
        collectorNumber: "521",
      })
    ).toEqual({ scryfallId: ID });
  });

  it("takes the set and number when the id is none", () => {
    expect(
      sourcePrinting({
        scryfallId: "521",
        setCode: "TRC",
        collectorNumber: "521",
      })
    ).toEqual({ setCode: "trc", collectorNumber: "521" });
  });

  it.each([
    [{}],
    [{ scryfallId: null, setCode: null, collectorNumber: "263" }],
    [{ scryfallId: null, setCode: "c21", collectorNumber: 263 }],
    [{ setCode: "c21", collectorNumber: "263 foil" }],
    [{ setCode: "c21) 1 (abc", collectorNumber: "5" }],
  ])("names no printing from %j", (facts) => {
    expect(sourcePrinting(facts)).toBeUndefined();
  });
});

describe("printingText", () => {
  it.each([
    [{ setCode: "plst", collectorNumber: "M19-235" }, "(PLST) M19-235"],
    [{ scryfallId: ID }, `[scryfall:${ID}]`],
  ])("writes %j as a line's end that reads back the same", (printing, text) => {
    expect(printingText(printing)).toBe(text);
    expect(splitPrinting(`Sol Ring ${text}`)).toEqual({
      name: "Sol Ring",
      printing,
    });
  });
});
