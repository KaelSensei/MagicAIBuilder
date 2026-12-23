import { describe, expect, it } from "vitest";
import { decklistAsItsFormatReadsIt } from "./decklist-command-zone";
import { parseTextDecklist } from "./import";

const TEXT =
  "Commander\n1 Tymna the Weaver (C16) 48\n1 Thrasios, Triton Hero\n\nCompanion\n1 Lurrus of the Dream-Den (IKO) 226\n\nDeck\n4 Lightning Bolt\n\nSideboard\n2 Negate";

describe("a decklist as its format reads it", () => {
  it("lists the cards under a Commander heading first in the main deck of a format without a commander, each in its printing", () => {
    expect(
      decklistAsItsFormatReadsIt(parseTextDecklist(TEXT), "modern")
    ).toEqual({
      commander: null,
      partner: null,
      // CR 702.139a: a companion needs no commander.
      companion: "Lurrus of the Dream-Den",
      commandZonePrintings: {
        companion: { setCode: "iko", collectorNumber: "226" },
      },
      cards: [
        {
          name: "Tymna the Weaver",
          quantity: 1,
          printing: { setCode: "c16", collectorNumber: "48" },
        },
        { name: "Thrasios, Triton Hero", quantity: 1 },
        { name: "Lightning Bolt", quantity: 4 },
        { name: "Negate", quantity: 2, zone: "sideboard" },
      ],
      errors: [],
    });
  });

  it("reads a list without a heading as it is", () => {
    const parsed = parseTextDecklist("4 Lightning Bolt");

    expect(decklistAsItsFormatReadsIt(parsed, "pauper")).toEqual(parsed);
  });

  it.each(["commander", "brawl", "oathbreaker"] as const)(
    "leaves the command zone alone in %s",
    (format) => {
      const parsed = parseTextDecklist(TEXT);

      expect(decklistAsItsFormatReadsIt(parsed, format)).toBe(parsed);
    }
  );
});
