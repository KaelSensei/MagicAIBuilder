/** The rules the suggestion prompt gives of a format other than Commander (I-42 requirement 5.2). */
import { describe, expect, it } from "vitest";
import { formatPrompt } from "./format-prompt";

describe("formatPrompt", () => {
  it.each([
    [
      "brawl",
      "Brawl: exactly 60 cards, one copy of each card except basic lands, 25 starting life. Suggest only cards legal in Brawl.",
    ],
    [
      "modern",
      "Modern: at least 60 cards, up to 4 copies of each card except basic lands, 20 starting life. Suggest only cards legal in Modern.",
    ],
  ])("gives %s its own size, copies and life", (format, rulesLine) => {
    expect(formatPrompt(format)).toMatchObject({
      rulesLine,
      hasBrackets: false,
    });
  });

  it.each([undefined, "commander", "canlander"])(
    "reads %s as Commander, whose rules the prompt assumes",
    (format) => {
      expect(formatPrompt(format)).toEqual({
        name: "Commander",
        rulesLine: null,
        hasBrackets: true,
      });
    }
  );
});
