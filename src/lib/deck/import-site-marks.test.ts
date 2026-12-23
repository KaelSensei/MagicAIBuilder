/**
 * What deck sites write on a decklist line beside its card: Moxfield's `#tag`, Archidekt's
 * `^label^` and TappedOut's `*CMDR*` (I-62 slice 1, I-37 requirement 7.6).
 *
 * Solitary: `parseTextDecklist` is pure. The same lines through the parser of the text a site
 * serves are in `lib/import/decklist-divergence.test.ts`.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { exportTappedOut, NO_EXPORT_CONTEXT } from "./export";
import { parseTextDecklist } from "./import";

const C21_263 = { setCode: "c21", collectorNumber: "263" };

describe("parseTextDecklist: the tags and labels of a deck site", () => {
  it("takes Moxfield's tags off the card's name, and says which it left out", () => {
    const parsed = parseTextDecklist(
      "1 Sol Ring (C21) 263 *F* #Mana Rock #!Staple"
    );

    expect(parsed.cards).toEqual([
      { name: "Sol Ring", quantity: 1, printing: C21_263 },
    ]);
    expect(parsed.taggedLines).toEqual([
      { name: "Sol Ring", tags: ["#Mana Rock", "#!Staple"] },
    ]);
  });

  // Archidekt writes the label last, its colour after a comma.
  it("takes Archidekt's label off the card's name, and gives it without its colour", () => {
    const parsed = parseTextDecklist(
      "1x Sol Ring (c21) 263 *F* [Ramp] ^To buy,#37d67a^"
    );

    expect(parsed.cards).toEqual([
      { name: "Sol Ring", quantity: 1, printing: C21_263 },
    ]);
    expect(parsed.taggedLines).toEqual([
      { name: "Sol Ring", tags: ["To buy"] },
    ]);
  });

  it.each([
    "1 Sol Ring # best turn one",
    "1 Sol Ring ^Have",
    "1 Sol Ring^2^",
    "1 Sol Ring #",
  ])("leaves in the name what is no tag or label: %s", (line) => {
    const parsed = parseTextDecklist(line);

    expect(parsed.cards).toEqual([{ name: line.slice(2), quantity: 1 }]);
    expect(parsed.taggedLines).toBeUndefined();
  });

  it("reads the name and leaves nothing out when a label holds only its colour", () => {
    const parsed = parseTextDecklist("1 Sol Ring ^,#37d67a^");

    expect(parsed.cards).toEqual([{ name: "Sol Ring", quantity: 1 }]);
    expect(parsed.taggedLines).toBeUndefined();
  });

  it("names the tags of the commander's line too, in decklist order", () => {
    const parsed = parseTextDecklist(
      "Commander\n1 Atraxa, Praetors' Voice #Boss\nDeck\n1 Sol Ring #Ramp"
    );

    expect(parsed.commander).toBe("Atraxa, Praetors' Voice");
    expect(parsed.taggedLines).toEqual([
      { name: "Atraxa, Praetors' Voice", tags: ["#Boss"] },
      { name: "Sol Ring", tags: ["#Ramp"] },
    ]);
  });
});

describe("parseTextDecklist: TappedOut's commander mark", () => {
  it("seats the card marked *CMDR* as the commander", () => {
    const parsed = parseTextDecklist(
      "1x Atraxa, Praetors' Voice *CMDR*\n1x Sol Ring"
    );

    expect(parsed.commander).toBe("Atraxa, Praetors' Voice");
    expect(parsed.cards).toEqual([{ name: "Sol Ring", quantity: 1 }]);
  });

  it("seats a second marked card as the partner, and leaves a third in the main deck", () => {
    const parsed = parseTextDecklist(
      [
        "1x Sidar Kondo of Jamuraa *CMDR*",
        "1x Vial Smasher the Fierce *CMDR*",
        "1x Sol Ring *CMDR*",
      ].join("\n")
    );

    expect(parsed).toMatchObject({
      commander: "Sidar Kondo of Jamuraa",
      partner: "Vial Smasher the Fierce",
      cards: [{ name: "Sol Ring", quantity: 1 }],
    });
  });

  it.each([
    "1x Sol Ring (C21) 263 *F* *CMDR*",
    "1x Sol Ring (C21) 263 *cmdr* *f*",
    "1x Sol Ring (C21) 263 *CMDR* #Boss",
  ])(
    "keeps the printing of a marked line, whatever stands beside: %s",
    (line) => {
      expect(parseTextDecklist(line)).toMatchObject({
        commander: "Sol Ring",
        commandZonePrintings: { commander: C21_263 },
        cards: [],
      });
    }
  );

  it("leaves a marked card where its Partner heading puts it", () => {
    expect(
      parseTextDecklist("Partner\n1 Tymna the Weaver *CMDR*")
    ).toMatchObject({ commander: null, partner: "Tymna the Weaver" });
  });

  it("reads back the commanders of the app's own TappedOut export", () => {
    const deck = aDeck({
      commander: aDeckCard({ id: "sidar", name: "Sidar Kondo of Jamuraa" }),
      partner: aDeckCard({ id: "vial", name: "Vial Smasher the Fierce" }),
      cards: [aDeckCard({ id: "ring", name: "Sol Ring" })],
    });

    expect(
      parseTextDecklist(exportTappedOut(deck, NO_EXPORT_CONTEXT))
    ).toMatchObject({
      commander: "Sidar Kondo of Jamuraa",
      partner: "Vial Smasher the Fierce",
      cards: [{ name: "Sol Ring", quantity: 1 }],
    });
  });
});
