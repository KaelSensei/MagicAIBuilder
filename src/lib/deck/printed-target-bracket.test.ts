import { describe, expect, it } from "vitest";
import { printedTargetBracket } from "./printed-target-bracket";

describe("printedTargetBracket", () => {
  it.each([1, 2, 3, 4, 5])(
    "prints the bracket %i a Commander deck is saved with",
    (targetBracket) => {
      expect(printedTargetBracket({ format: "commander", targetBracket })).toBe(
        targetBracket
      );
    }
  );

  it.each(["brawl", "modern", "pauper"])(
    "prints none for a %s deck, whose stored bracket is only the column's default",
    (format) => {
      expect(printedTargetBracket({ format, targetBracket: 3 })).toBeNull();
    }
  );

  it.each([0, 6])(
    "prints none for %i, which is not a bracket",
    (targetBracket) => {
      expect(
        printedTargetBracket({ format: "commander", targetBracket })
      ).toBeNull();
    }
  );
});
