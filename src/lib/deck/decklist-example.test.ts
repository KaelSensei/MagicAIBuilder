/** The sample decklist fits the deck's format, and the import reads it as shown. */
import { describe, expect, it } from "vitest";
import { decklistExample } from "./decklist-example";
import { parseTextDecklist } from "./import";

/** Reads a sample as the player's list, without the "..." that stands for the rest. */
function read(example: string) {
  return parseTextDecklist(example.replace("...", ""));
}

describe("the sample decklist", () => {
  it.each(["commander", "brawl", "oathbreaker"] as const)(
    "shows how to name the commander in %s",
    (format) => {
      expect(read(decklistExample(format)).commander).toBe(
        "Atraxa, Praetors' Voice"
      );
    }
  );

  it.each([
    "standard",
    "pioneer",
    "modern",
    "legacy",
    "vintage",
    "pauper",
  ] as const)(
    "shows four copies and a sideboard, and no commander, in %s",
    (format) => {
      const example = decklistExample(format);

      expect(example).not.toMatch(/commander/i);
      expect(read(example)).toMatchObject({
        commander: null,
        cards: [
          { name: "Opt", quantity: 4 },
          { name: "Island", quantity: 20 },
          { name: "Negate", quantity: 3, zone: "sideboard" },
        ],
      });
    }
  );
});
