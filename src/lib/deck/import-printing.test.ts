/**
 * The printing a decklist line names, `(SET) number`, kept as data by the text
 * parser (I-62 slice 1, I-57 requirement 3.2).
 *
 * Solitary: `parseTextDecklist` is pure. The names, sections and quantities it
 * reads are pinned in `import.test.ts`; the lookup that uses the printing is in
 * `import-lookup.test.ts`. Collector numbers are quoted from Scryfall.
 */
import { describe, expect, it } from "vitest";
import { parseTextDecklist } from "./import";

describe("parseTextDecklist: the printing a line names", () => {
  it("keeps the set code and collector number beside the name and quantity", () => {
    expect(parseTextDecklist("3x Sol Ring (C21) 263").cards).toEqual([
      {
        name: "Sol Ring",
        quantity: 3,
        printing: { setCode: "c21", collectorNumber: "263" },
      },
    ]);
  });

  it.each([
    ["1 Wastes (OGW) 184a", "Wastes", "ogw", "184a"],
    [
      "1 Liliana, Dreadhorde General (WAR) 97★",
      "Liliana, Dreadhorde General",
      "war",
      "97★",
    ],
    ["1 Army of Allah (ARN) 2†", "Army of Allah", "arn", "2†"],
    [
      "1 Fountain of Renewal (PLST) M19-235",
      "Fountain of Renewal",
      "plst",
      "M19-235",
    ],
    ["1 Snuff Out (pmei) 2024-1", "Snuff Out", "pmei", "2024-1"],
    [
      "1 Etali, Primal Conqueror // Etali, Primal Sickness (MOM) 137",
      "Etali, Primal Conqueror // Etali, Primal Sickness",
      "mom",
      "137",
    ],
  ])("reads the printing of %s", (line, name, setCode, collectorNumber) => {
    expect(parseTextDecklist(line).cards).toEqual([
      { name, quantity: 1, printing: { setCode, collectorNumber } },
    ]);
  });

  it("reads the printing written before an Archidekt category", () => {
    expect(
      parseTextDecklist("1x Arcane Signet (eld) 331 [Ramp]").cards
    ).toEqual([
      {
        name: "Arcane Signet",
        quantity: 1,
        printing: { setCode: "eld", collectorNumber: "331" },
      },
    ]);
  });

  it.each(["1 Sol Ring [Ramp] (C21) 263", "1 Sol Ring  [Ramp]  (C21)   263"])(
    "reads the printing written after a category, however the line is spaced: %s",
    (line) => {
      expect(parseTextDecklist(line).cards).toEqual([
        {
          name: "Sol Ring",
          quantity: 1,
          printing: { setCode: "c21", collectorNumber: "263" },
        },
      ]);
    }
  );

  // Moxfield, Archidekt and ManaBox write *F* for foil and *E* for etched; TappedOut writes *f*.
  // Archidekt puts the mark before its category, two spaces apart. The deck stores no finish yet
  // (I-37 slice 12), so the mark is dropped and nothing is said about it.
  it.each([
    "1 Sol Ring (C21) 263 *F*",
    "1 Sol Ring (C21) 263 *f*",
    "1 Sol Ring (C21) 263 *E*",
    "1x Sol Ring (c21) 263 *F* [Ramp]",
    "1x Sol Ring (c21) 263 *F*  [Ramp{top}]",
    "1x Sol Ring (c21) 263 [Ramp] *F*",
    "1x Sol Ring [Ramp] (c21) 263 *E*",
  ])("reads the printing written before a finish mark: %s", (line) => {
    expect(parseTextDecklist(line).cards).toEqual([
      {
        name: "Sol Ring",
        quantity: 1,
        printing: { setCode: "c21", collectorNumber: "263" },
      },
    ]);
  });

  it.each(["1 Sol Ring *F*", "1 Sol Ring (C21) *F*", "1x Sol Ring *E* [Ramp]"])(
    "reads the name alone before a finish mark: %s",
    (line) => {
      expect(parseTextDecklist(line).cards).toEqual([
        { name: "Sol Ring", quantity: 1 },
      ]);
    }
  );

  it.each(["1 Sol Ring *CMDR*", "1 Sol Ring *Foil*", "1 *F* Sol Ring"])(
    "leaves in the name what is no finish mark at its end: %s",
    (line) => {
      expect(parseTextDecklist(line).cards).toEqual([
        { name: line.slice(2), quantity: 1 },
      ]);
    }
  );

  // The CSV reader writes this form for a row that carries a Scryfall id (I-62 requirement 6.1).
  it("reads the printing a line names by its Scryfall id, whatever the id's case", () => {
    expect(
      parseTextDecklist(
        "2 Island [scryfall:A73297D2-580c-4174-a427-265f6916d09f]\n1 Sol Ring [scryfall:263]"
      ).cards
    ).toEqual([
      {
        name: "Island",
        quantity: 2,
        printing: { scryfallId: "a73297d2-580c-4174-a427-265f6916d09f" },
      },
      { name: "Sol Ring [scryfall:263]", quantity: 1 },
    ]);
  });

  it("keeps the same card in two printings as two lines", () => {
    expect(
      parseTextDecklist("5 Island (ONE) 270\n4 Island (NEO) 293").cards
    ).toEqual([
      {
        name: "Island",
        quantity: 5,
        printing: { setCode: "one", collectorNumber: "270" },
      },
      {
        name: "Island",
        quantity: 4,
        printing: { setCode: "neo", collectorNumber: "293" },
      },
    ]);
  });

  it("keeps the printing of a sideboard line with its zone", () => {
    expect(parseTextDecklist("Sideboard\n2 Negate (MOM) 68").cards).toEqual([
      {
        name: "Negate",
        quantity: 2,
        zone: "sideboard",
        printing: { setCode: "mom", collectorNumber: "68" },
      },
    ]);
  });

  it("keeps the printings of the commander, partner and companion, whose slots hold names", () => {
    const parsed = parseTextDecklist(
      [
        "Commander",
        "1 Thrasios, Triton Hero (C16) 46",
        "1 Tymna the Weaver (C16) 48",
        "Companion",
        "1 Lurrus of the Dream-Den (IKO) 226",
      ].join("\n")
    );

    expect(parsed).toMatchObject({
      commander: "Thrasios, Triton Hero",
      partner: "Tymna the Weaver",
      companion: "Lurrus of the Dream-Den",
      commandZonePrintings: {
        commander: { setCode: "c16", collectorNumber: "46" },
        partner: { setCode: "c16", collectorNumber: "48" },
        companion: { setCode: "iko", collectorNumber: "226" },
      },
    });
  });

  it("names no printing for a line without one, a set code alone, or words after parentheses", () => {
    const parsed = parseTextDecklist(
      [
        "Commander",
        "1 Atraxa, Praetors' Voice",
        "Deck",
        "1 Sol Ring",
        "1 Command Tower (CMR)",
        "1 Test Card (custom) proxy",
      ].join("\n")
    );

    expect(parsed.commandZonePrintings).toBeUndefined();
    expect(parsed.cards).toEqual([
      { name: "Sol Ring", quantity: 1 },
      { name: "Command Tower", quantity: 1 },
      { name: "Test Card (custom) proxy", quantity: 1 },
    ]);
  });
});
