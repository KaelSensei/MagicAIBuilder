import { describe, it, expect } from "vitest";
import { parsePlainTextDecklist } from "./decklist-parse";

/**
 * This parser eats whatever a third-party site returns, so the interesting
 * cases are the hostile and the malformed, not the tidy decklist.
 */

describe("parsePlainTextDecklist", () => {
  it.each(["c21", "C21", "mh3", "Mh3"])("keeps the printing edition code %s names, without changing roles or zones", (setCode) => {
    const printing = (collectorNumber: string) => ({ setCode: setCode.toLowerCase(), collectorNumber });
    const cards = parsePlainTextDecklist([
      "Commander", `1 Atraxa, Praetors' Voice (${setCode}) 1`,
      "Sideboard", `2 Negate (${setCode}) 42`,
      "Considering", `3 Ponder (${setCode}) 7`,
    ].join("\n"));
    expect(cards).toEqual([
      { name: "Atraxa, Praetors' Voice", quantity: 1, isCommander: true, isPartner: false, zone: "main", printing: printing("1") },
      { name: "Negate", quantity: 2, isCommander: false, isPartner: false, zone: "sideboard", printing: printing("42") },
      { name: "Ponder", quantity: 3, isCommander: false, isPartner: false, zone: "maybeboard", printing: printing("7") },
    ]);
  });

  it("preserves uppercase quantity markers across command and secondary zones", () => {
    const cards = parsePlainTextDecklist([
      "Commander", "1X Atraxa, Praetors' Voice", "Deck", "4X Island",
      "Sideboard", "2X Negate", "Considering", "3X Ponder",
    ].join("\n"));
    expect(cards).toEqual([
      { name: "Atraxa, Praetors' Voice", quantity: 1, isCommander: true, isPartner: false, zone: "main" },
      { name: "Island", quantity: 4, isCommander: false, isPartner: false, zone: "main" },
      { name: "Negate", quantity: 2, isCommander: false, isPartner: false, zone: "sideboard" },
      { name: "Ponder", quantity: 3, isCommander: false, isPartner: false, zone: "maybeboard" },
    ]);
  });

  it.each([":", " (1):"])("recognizes colon-terminated section headings %s", (suffix) => {
    const cards = parsePlainTextDecklist([
      `Commander${suffix}`, "1 Thrasios, Triton Hero",
      `// Partner${suffix}`, "1 Tymna the Weaver",
      `# Sideboard${suffix}`, "1 Negate",
      `Considering${suffix}`, "1 Ponder",
      `Deck${suffix}`, "1 Sol Ring",
    ].join("\n"));
    expect(cards.map(({ name, isCommander, isPartner, zone }) => ({ name, isCommander, isPartner, zone }))).toEqual([
      { name: "Thrasios, Triton Hero", isCommander: true, isPartner: false, zone: "main" },
      { name: "Tymna the Weaver", isCommander: false, isPartner: true, zone: "main" },
      { name: "Negate", isCommander: false, isPartner: false, zone: "sideboard" },
      { name: "Ponder", isCommander: false, isPartner: false, zone: "maybeboard" },
      { name: "Sol Ring", isCommander: false, isPartner: false, zone: "main" },
    ]);
  });

  it.each(["\r", "\r\n", "\n"])("preserves zones with line separator %j", (separator) => {
    const cards = parsePlainTextDecklist([
      "Commander", "1 Atraxa, Praetors' Voice", "Deck", "2 Island",
      "Sideboard", "1 Negate", "Considering", "1 Ponder",
    ].join(separator));

    expect(cards).toEqual([
      { name: "Atraxa, Praetors' Voice", quantity: 1, isCommander: true, isPartner: false, zone: "main" },
      { name: "Island", quantity: 2, isCommander: false, isPartner: false, zone: "main" },
      { name: "Negate", quantity: 1, isCommander: false, isPartner: false, zone: "sideboard" },
      { name: "Ponder", quantity: 1, isCommander: false, isPartner: false, zone: "maybeboard" },
    ]);
  });

  it("parses quantity and name, with or without the x", () => {
    const cards = parsePlainTextDecklist("1 Sol Ring\n4x Lightning Bolt");
    expect(cards).toEqual([
      { name: "Sol Ring", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
      { name: "Lightning Bolt", quantity: 4, isCommander: false, isPartner: false, zone: "main" },
    ]);
  });

  it("skips lines that are not quantity-prefixed rather than importing them as cards", () => {
    expect(parsePlainTextDecklist("Sol Ring\n\nrandom text")).toEqual([]);
  });

  it("marks only the first card after a Commander header as the commander", () => {
    const cards = parsePlainTextDecklist(
      "// Commander\n1 Atraxa, Praetors' Voice\n1 Sol Ring"
    );
    expect(cards[0]).toMatchObject({ name: "Atraxa, Praetors' Voice", isCommander: true });
    expect(cards[1]).toMatchObject({ name: "Sol Ring", isCommander: false });
  });

  it("imports the second card in a counted Commander (2) section as partner", () => {
    const cards = parsePlainTextDecklist([
      "Commander (2)",
      "1 Thrasios, Triton Hero",
      "1 Tymna the Weaver",
      "Mainboard",
      "1 Sol Ring",
    ].join("\n"));

    expect(cards).toEqual([
      { name: "Thrasios, Triton Hero", quantity: 1, isCommander: true, isPartner: false, zone: "main" },
      { name: "Tymna the Weaver", quantity: 1, isCommander: false, isPartner: true, zone: "main" },
      { name: "Sol Ring", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
    ]);
  });

  it("preserves the full name of a split card in a plain-text decklist", () => {
    expect(parsePlainTextDecklist("1 Fire // Ice")).toEqual([
      { name: "Fire // Ice", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
    ]);
  });

  it("still strips an uppercase annotation after a multiword card name", () => {
    expect(parsePlainTextDecklist("1 Sol Ring // Foil")).toEqual([
      { name: "Sol Ring", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
    ]);
  });

  it("leaves the commander section when a Deck or Sideboard header follows", () => {
    const cards = parsePlainTextDecklist("# Commander\n# Deck\n1 Sol Ring");
    expect(cards[0].isCommander).toBe(false);
  });

  it("preserves a companion section as a companion role", () => {
    const cards = parsePlainTextDecklist("Companion\n1 Keruga, the Macrosage\nDeck\n1 Sol Ring");

    expect(cards[0]).toMatchObject({
      name: "Keruga, the Macrosage",
      isCompanion: true,
      zone: "main",
    });
    expect(cards[1]).toMatchObject({ name: "Sol Ring" });
    expect(cards[1].isCompanion).toBeFalsy();
  });

  it("treats a 99 heading as the main deck rather than a card", () => {
    const cards = parsePlainTextDecklist("Sideboard\n1 Negate\n// 99\n1 Sol Ring");
    expect(cards).toEqual([
      { name: "Negate", quantity: 1, isCommander: false, isPartner: false, zone: "sideboard" },
      { name: "Sol Ring", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
    ]);
  });

  it("preserves partner and secondary zones across text section headers", () => {
    const cards = parsePlainTextDecklist([
      "# Commander",
      "1 Thrasios, Triton Hero",
      "// Partner",
      "1 Tymna the Weaver",
      "// Sideboard",
      "2 Negate",
      "Considering",
      "1 Ponder",
      "Deck",
      "1 Sol Ring",
    ].join("\n"));

    expect(cards).toEqual([
      { name: "Thrasios, Triton Hero", quantity: 1, isCommander: true, isPartner: false, zone: "main" },
      { name: "Tymna the Weaver", quantity: 1, isCommander: false, isPartner: true, zone: "main" },
      { name: "Negate", quantity: 2, isCommander: false, isPartner: false, zone: "sideboard" },
      { name: "Ponder", quantity: 1, isCommander: false, isPartner: false, zone: "maybeboard" },
      { name: "Sol Ring", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
    ]);
  });

  it("returns to the main zone after a Main Deck heading", () => {
    const cards = parsePlainTextDecklist("Sideboard\n1 Negate\nMain Deck\n1 Sol Ring");

    expect(cards.map(({ name, zone }) => ({ name, zone }))).toEqual([
      { name: "Negate", zone: "sideboard" },
      { name: "Sol Ring", zone: "main" },
    ]);
  });

  it("recognizes section headings with counts in downloaded decklists", () => {
    const cards = parsePlainTextDecklist([
      "Commander (1)",
      "1 Atraxa, Praetors' Voice",
      "Deck (1)",
      "1 Sol Ring",
      "Sideboard (2)",
      "2 Negate",
      "Considering (1)",
      "1 Ponder",
    ].join("\n"));

    expect(cards.map(({ name, isCommander, zone }) => ({ name, isCommander, zone }))).toEqual([
      { name: "Atraxa, Praetors' Voice", isCommander: true, zone: "main" },
      { name: "Sol Ring", isCommander: false, zone: "main" },
      { name: "Negate", isCommander: false, zone: "sideboard" },
      { name: "Ponder", isCommander: false, zone: "maybeboard" },
    ]);
  });

  it("strips a trailing set code and a // or | comment from the name", () => {
    const cards = parsePlainTextDecklist("1 Sol Ring (C21) 263\n1 Counterspell // draw engine");
    expect(cards.map((c) => c.name)).toEqual(["Sol Ring", "Counterspell"]);
  });

  it("keeps the printing of a ManaBox set suffix whose collector number has a letter variant", () => {
    expect(parsePlainTextDecklist("1 Wastes (OGW) 184a")).toEqual([
      { name: "Wastes", quantity: 1, isCommander: false, isPartner: false, zone: "main", printing: { setCode: "ogw", collectorNumber: "184a" } },
    ]);
  });

  it("accepts CardNexus foil markers without treating them as part of the card name", () => {
    expect(parsePlainTextDecklist("4x Lightning Bolt (M10) 146 *F*")).toEqual([
      { name: "Lightning Bolt", quantity: 4, isCommander: false, isPartner: false, zone: "main", printing: { setCode: "m10", collectorNumber: "146" } },
    ]);
  });

  it.each([
    ["1 Fire // Ice (DMR) 215", "Fire // Ice", "dmr", "215"],
    ["1 Etali, Primal Conqueror // Etali, Primal Sickness (MOM) 137 *F*", "Etali, Primal Conqueror", "mom", "137"],
    ["1 Sol Ring (C21) 263 // turn one", "Sol Ring", "c21", "263"],
    ["1 Sol Ring (C21) 263 | turn one", "Sol Ring", "c21", "263"],
  ])("keeps the printing written after a two-part name or before a comment: %s", (line, name, setCode, collectorNumber) => {
    expect(parsePlainTextDecklist(line)).toMatchObject([
      { name, printing: { setCode, collectorNumber } },
    ]);
  });

  it("keeps both halves of a split card while stripping a trailing comment", () => {
    const cards = parsePlainTextDecklist("1 Fire // Ice // foil\n1 Sol Ring // Foil");
    expect(cards.map((card) => card.name)).toEqual(["Fire // Ice", "Sol Ring"]);
  });

  it("clamps an absurd quantity instead of trusting it", () => {
    const cards = parsePlainTextDecklist("999 Sol Ring");
    expect(cards[0].quantity).toBe(99);
  });

  it("stops after 500 lines, so a huge paste cannot pin the parser", () => {
    const huge = Array.from({ length: 900 }, (_, i) => `1 Card ${i}`).join("\n");
    expect(parsePlainTextDecklist(huge)).toHaveLength(500);
  });

  it("drops a line whose name is only a comment suffix", () => {
    expect(parsePlainTextDecklist("1 // just a note")).toEqual([]);
  });

  it("returns nothing for empty input", () => {
    expect(parsePlainTextDecklist("")).toEqual([]);
  });

  it("tolerates CRLF line endings, which is what most downloads use", () => {
    expect(parsePlainTextDecklist("1 Sol Ring\r\n2 Island")).toHaveLength(2);
  });

  it("seats the first two cards marked *CMDR*, wherever they are listed, and no third", () => {
    const cards = parsePlainTextDecklist([
      "1x Sol Ring",
      "1x Sidar Kondo of Jamuraa *CMDR*",
      "Sideboard",
      "1x Vial Smasher the Fierce *CMDR* // the other half",
      "1x Negate *CMDR*",
    ].join("\n"));
    expect(cards).toMatchObject([
      { name: "Sol Ring", isCommander: false, isPartner: false, zone: "main" },
      { name: "Sidar Kondo of Jamuraa", isCommander: true, isPartner: false, zone: "main" },
      { name: "Vial Smasher the Fierce", isCommander: false, isPartner: true, zone: "main" },
      { name: "Negate", isCommander: false, isPartner: false, zone: "sideboard" },
    ]);
  });

  it("leaves a marked card where its Partner or Companion heading puts it", () => {
    const cards = parsePlainTextDecklist(
      "Partner\n1 Tymna the Weaver *CMDR*\nCompanion\n1 Lurrus of the Dream-Den *CMDR*"
    );
    expect(cards).toMatchObject([
      { name: "Tymna the Weaver", isCommander: false, isPartner: true },
      { name: "Lurrus of the Dream-Den", isCommander: false, isCompanion: true },
    ]);
  });

  it("reads French headings, and a card type's as a group of the zone it stands in", () => {
    const cards = parsePlainTextDecklist(
      [
        "Commandants (2)",
        "1 Thrasios, Triton Hero",
        "1 Tymna the Weaver",
        "Terrains (30)",
        "30 Island",
        "Réserve",
        "Éphémères",
        "1 Negate",
      ].join("\n")
    );
    expect(cards).toMatchObject([
      { name: "Thrasios, Triton Hero", isCommander: true },
      { name: "Tymna the Weaver", isPartner: true },
      { name: "Island", quantity: 30, isPartner: false, zone: "main" },
      { name: "Negate", zone: "sideboard" },
    ]);
  });

  it("adds no copy of a card listed with 0 copies", () => {
    expect(parsePlainTextDecklist("0 Island\n1 Sol Ring")).toMatchObject([
      { name: "Sol Ring", quantity: 1 },
    ]);
  });
});
