import { describe, it, expect } from "vitest";
import { parseTextDecklist, exportToText } from "./import";
import type { DeckCard } from "./types";
import { PLAIN_TEXT_IMPORT_V1 } from "./fixtures/plain-text-v1";
import { MOXFIELD_IMPORT_V1 } from "./fixtures/moxfield-v1";

describe("parseTextDecklist", () => {
  it("preserves names while trimming spaced category suffixes and ignores unknown tags", () => {
    const spaces = " ".repeat(4096);
    const result = parseTextDecklist(`1 Sol Ring${spaces}[Ramp]   \n1 Card [Unknown]\n1 Card[Ramp]\n1 Island${spaces}!`);

    expect(result.cards).toEqual([
      { name: "Sol Ring", quantity: 1 },
      { name: "Card [Unknown]", quantity: 1 },
      { name: "Card[Ramp]", quantity: 1 },
      { name: `Island${spaces}!`.slice(0, 200), quantity: 1 },
    ]);
  });

  it("removes Archidekt category tags before resolving pasted card names", () => {
    const result = parseTextDecklist(`Commander (1)
1x Atraxa, Praetors' Voice [Commander{top}]

Mainboard (1)
1x Sol Ring [Ramp]

Sideboard (2)
2x Negate [Removal]`);

    expect(result).toMatchObject({
      commander: "Atraxa, Praetors' Voice",
      cards: [
        { name: "Sol Ring", quantity: 1 },
        { name: "Negate", quantity: 2, zone: "sideboard" },
      ],
      errors: [],
    });
  });

  it("keeps the moxfield/v1 import contract", () => {
    expect(parseTextDecklist(MOXFIELD_IMPORT_V1.input)).toMatchObject(
      MOXFIELD_IMPORT_V1.expected
    );
  });

  it("keeps the plain-text/v1 import contract", () => {
    expect(parseTextDecklist(PLAIN_TEXT_IMPORT_V1.input)).toMatchObject(
      PLAIN_TEXT_IMPORT_V1.expected
    );
  });

  it("returns empty result for empty string", () => {
    const result = parseTextDecklist("");
    expect(result.commander).toBeNull();
    expect(result.partner).toBeNull();
    expect(result.cards).toHaveLength(0);
    expect(result.errors).toHaveLength(0);
  });

  it("returns error for non-string input", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = parseTextDecklist(null as any);
    expect(result.errors).toContain("Invalid input");
  });

  it("parses simple card list", () => {
    const text = "4 Lightning Bolt\n2 Island";
    const result = parseTextDecklist(text);
    expect(result.cards).toHaveLength(2);
    expect(result.cards[0]).toEqual({ name: "Lightning Bolt", quantity: 4 });
    expect(result.cards[1]).toEqual({ name: "Island", quantity: 2 });
  });

  it("parses cards with x quantity notation", () => {
    const result = parseTextDecklist("3x Sol Ring");
    expect(result.cards[0]).toEqual({ name: "Sol Ring", quantity: 3 });
  });

  it("parses commander section", () => {
    const text = "Commander\n1 Atraxa, Praetors Voice\n\nDeck\n4 Sol Ring";
    const result = parseTextDecklist(text);
    expect(result.commander).toBe("Atraxa, Praetors Voice");
    expect(result.cards[0]).toEqual({ name: "Sol Ring", quantity: 4 });
  });

  it("parses partner from commander section", () => {
    const text = "Commander\n1 Thrasios, Triton Hero\n1 Tymna the Weaver\n\nDeck\n98 Forest";
    const result = parseTextDecklist(text);
    expect(result.commander).toBe("Thrasios, Triton Hero");
    expect(result.partner).toBe("Tymna the Weaver");
  });

  it("parses a dedicated partner section instead of adding the partner to the deck", () => {
    const result = parseTextDecklist("Commander\n1 Thrasios\nPartner\n1 Tymna\nDeck\n1 Sol Ring");
    expect(result.partner).toBe("Tymna");
    expect(result.cards).toEqual([{ name: "Sol Ring", quantity: 1 }]);
  });

  it("parses a companion section separately from the main deck", () => {
    const result = parseTextDecklist("Companion\n1 Lurrus of the Dream-Den\nDeck\n1 Mishra's Bauble");
    expect(result.companion).toBe("Lurrus of the Dream-Den");
    expect(result.cards).toEqual([{ name: "Mishra's Bauble", quantity: 1 }]);
  });

  it("preserves sideboard quantity and zone", () => {
    const result = parseTextDecklist("Deck\n1 Sol Ring\nSideboard\n3 Negate");
    expect(result.cards).toEqual([
      { name: "Sol Ring", quantity: 1 },
      { name: "Negate", quantity: 3, zone: "sideboard" },
    ]);
  });

  it("returns to the main deck after a Main Deck heading", () => {
    const result = parseTextDecklist("Sideboard\n1 Negate\nMain Deck\n1 Sol Ring");
    expect(result.cards).toEqual([
      { name: "Negate", quantity: 1, zone: "sideboard" },
      { name: "Sol Ring", quantity: 1 },
    ]);
  });

  it("preserves considering quantity and zone", () => {
    const result = parseTextDecklist("Deck\n1 Sol Ring\nConsidering\n2 Counterspell");
    expect(result.cards).toEqual([
      { name: "Sol Ring", quantity: 1 },
      { name: "Counterspell", quantity: 2, zone: "maybeboard" },
    ]);
  });

  it("ignores comment lines starting with //", () => {
    const result = parseTextDecklist("// this is a comment\n4 Lightning Bolt");
    expect(result.cards).toHaveLength(1);
  });

  it("ignores comment lines starting with #", () => {
    const result = parseTextDecklist("# header\n4 Counterspell");
    expect(result.cards).toHaveLength(1);
  });

  it("uses commented section headings without treating ordinary comments as cards", () => {
    const result = parseTextDecklist([
      "// Commander",
      "1 Atraxa, Praetors' Voice",
      "# Deck",
      "1 Sol Ring",
      "// Sideboard",
      "2 Negate",
      "# note: this is not a card",
    ].join("\n"));

    expect(result.commander).toBe("Atraxa, Praetors' Voice");
    expect(result.cards).toEqual([
      { name: "Sol Ring", quantity: 1 },
      { name: "Negate", quantity: 2, zone: "sideboard" },
    ]);
  });

  it("reads a count written with the multiplication sign, as the app's own lists show it", () => {
    expect(parseTextDecklist("2× Sol Ring\n10×  Island").cards).toEqual([
      { name: "Sol Ring", quantity: 2 },
      { name: "Island", quantity: 10 },
    ]);
  });

  it("strips set code from card name", () => {
    const result = parseTextDecklist("1 Lightning Bolt (M11) 150");
    expect(result.cards[0].name).toBe("Lightning Bolt");
  });

  it("accepts uppercase quantity markers without changing roles or zones", () => {
    const result = parseTextDecklist("Commander\n1X Atraxa, Praetors' Voice\nSideboard\n2X Negate");
    expect(result.commander).toBe("Atraxa, Praetors' Voice");
    expect(result.cards).toEqual([{ name: "Negate", quantity: 2, zone: "sideboard" }]);
  });

  it("strips a standalone uppercase set code but keeps normal parenthetical text", () => {
    const result = parseTextDecklist("1 Sol Ring (C21)\n1 Test Card (custom)");
    expect(result.cards.map((card) => card.name)).toEqual([
      "Sol Ring",
      "Test Card (custom)",
    ]);
  });

  it("strips a standalone lowercase set code", () => {
    const result = parseTextDecklist("1 Sol Ring (c21)");

    expect(result.cards[0]?.name).toBe("Sol Ring");
  });

  it("strips HTML tags from card name", () => {
    const result = parseTextDecklist("1 <b>Sol Ring</b>");
    expect(result.cards[0].name).toBe("Sol Ring");
  });

  it("preserves localized card names and Unicode punctuation", () => {
    const result = parseTextDecklist("1 渦まく知識\n1 Astarion’s Thirst");
    expect(result.cards.map((card) => card.name)).toEqual([
      "渦まく知識",
      "Astarion’s Thirst",
    ]);
  });

  it("removes invisible control characters from localized names", () => {
    const result = parseTextDecklist("1 渦ま\u200bく知識\u0000");
    expect(result.cards[0].name).toBe("渦まく知識");
  });

  it("clamps quantity above 99 to 99", () => {
    const result = parseTextDecklist("200 Forest");
    expect(result.cards[0].quantity).toBe(99);
  });

  it("reads a line without a count as one copy", () => {
    const result = parseTextDecklist("Forest");
    expect(result.cards[0].quantity).toBe(1);
  });

  it("ignores blank lines", () => {
    const result = parseTextDecklist("4 Lightning Bolt\n\n\n2 Island");
    expect(result.cards).toHaveLength(2);
  });

  it("resets commander section on Deck header", () => {
    const text = "Commander\n1 Atraxa\n\nDeck\n4 Forest";
    const result = parseTextDecklist(text);
    expect(result.cards[0].name).toBe("Forest");
    expect(result.commander).toBe("Atraxa");
  });

  it("resets commander section on 99 header", () => {
    const text = "Commander\n1 Atraxa\n\n99\n4 Forest";
    const result = parseTextDecklist(text);
    expect(result.cards[0].name).toBe("Forest");
  });

  it("handles mainboard header", () => {
    const text = "Commander\n1 Atraxa\n\nMainboard\n3 Counterspell";
    const result = parseTextDecklist(text);
    expect(result.cards[0].name).toBe("Counterspell");
  });

  it("reads a list under the site's French headings, and takes none of them for a card", () => {
    const result = parseTextDecklist(
      [
        "Commandant",
        "1 Talrand, Sky Summoner",
        "",
        "Créatures (1)",
        "1 Baral, Chief of Compliance",
        "",
        "Terrains (30)",
        "30 Island",
        "",
        "Réserve",
        "1 Negate",
        "",
        "À considérer :",
        "1 Counterspell",
      ].join("\n")
    );

    expect(result).toMatchObject({
      commander: "Talrand, Sky Summoner",
      partner: null,
      cards: [
        { name: "Baral, Chief of Compliance", quantity: 1 },
        { name: "Island", quantity: 30 },
        { name: "Negate", quantity: 1, zone: "sideboard" },
        { name: "Counterspell", quantity: 1, zone: "maybeboard" },
      ],
    });
  });

  it("leaves out a line that asks for 0 copies, and names it", () => {
    const result = parseTextDecklist(
      "Commander\n0 Talrand, Sky Summoner\nDeck\n0 Island (MH3) 310\n1 Sol Ring"
    );

    expect(result.commander).toBeNull();
    expect(result.cards).toEqual([{ name: "Sol Ring", quantity: 1 }]);
    expect(result.zeroCopyNames).toEqual(["Talrand, Sky Summoner", "Island"]);
  });

  it("recognizes colon-terminated section headings and counted headings", () => {
    const result = parseTextDecklist([
      "Commander:",
      "1 Atraxa, Praetors' Voice",
      "Deck:",
      "1 Sol Ring",
      "Sideboard (2):",
      "2 Negate",
      "Considering:",
      "1 Ponder",
    ].join("\n"));

    expect(result.commander).toBe("Atraxa, Praetors' Voice");
    expect(result.cards).toEqual([
      { name: "Sol Ring", quantity: 1 },
      { name: "Negate", quantity: 2, zone: "sideboard" },
      { name: "Ponder", quantity: 1, zone: "maybeboard" },
    ]);
  });

  it("limits to 500 lines", () => {
    const lines = Array.from({ length: 600 }, (_, i) => `1 Card${i}`).join("\n");
    const result = parseTextDecklist(lines);
    expect(result.cards.length).toBeLessThanOrEqual(500);
  });

  it("skips empty card names after parsing", () => {
    // A line that is just a number with empty name
    const result = parseTextDecklist("4 \n2 Island");
    expect(result.cards.some((c) => c.name === "")).toBe(false);
  });

  it("adds an error when a numbered line has an empty name after sanitization", () => {
    const result = parseTextDecklist("4 <>");
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toContain("Skipped empty");
  });

  it("puts third+ commander-section cards into the main deck", () => {
    const text = "Commander\n1 Thrasios\n1 Tymna\n1 Sol Ring\nDeck\n1 Forest";
    const result = parseTextDecklist(text);
    expect(result.commander).toBe("Thrasios");
    expect(result.partner).toBe("Tymna");
    expect(result.cards.some((c) => c.name === "Sol Ring")).toBe(true);
  });
});

describe("exportToText", () => {
  const makeCard = (name: string, quantity = 1): DeckCard =>
    ({
      id: "1",
      scryfallId: "abc",
      name,
      quantity,
      category: "other",
      zone: "main",
      manaCost: "",
      cmc: 0,
      typeLine: "",
      oracleText: "",
      colorIdentity: [],
      isGameChanger: false,
      isBanned: false,
      price: null,
      imageUri: "",
      artCropUri: "",
      isCommander: false,
      isPartner: false,
    } as unknown as DeckCard);

  it("exports commander section when commander provided", () => {
    const result = exportToText(makeCard("Atraxa, Praetors Voice"), null, []);
    expect(result).toContain("Commander");
    expect(result).toContain("1 Atraxa, Praetors Voice");
  });

  it("exports partner section when partner provided", () => {
    const result = exportToText(
      makeCard("Thrasios"),
      makeCard("Tymna"),
      []
    );
    expect(result).toContain("Partner");
    expect(result).toContain("1 Tymna");
  });

  it("always includes Deck section", () => {
    const result = exportToText(null, null, [makeCard("Lightning Bolt", 4)]);
    expect(result).toContain("Deck");
    expect(result).toContain("4 Lightning Bolt");
  });

  it("exports multiple cards with correct quantities", () => {
    const result = exportToText(null, null, [
      makeCard("Sol Ring", 1),
      makeCard("Forest", 30),
    ]);
    expect(result).toContain("1 Sol Ring");
    expect(result).toContain("30 Forest");
  });

  it("handles null commander and partner", () => {
    const result = exportToText(null, null, []);
    expect(result).toContain("Deck");
    expect(result).not.toContain("Commander");
    expect(result).not.toContain("Partner");
  });

  it("round-trips partner, companion and secondary zones", () => {
    const text = exportToText(
      makeCard("Thrasios"),
      makeCard("Tymna"),
      [makeCard("Sol Ring"), { ...makeCard("Negate", 3), zone: "sideboard" }, { ...makeCard("Counterspell", 2), zone: "maybeboard" }],
      makeCard("Lurrus of the Dream-Den")
    );
    const parsed = parseTextDecklist(text);
    expect(parsed.commander).toBe("Thrasios");
    expect(parsed.partner).toBe("Tymna");
    expect(parsed.companion).toBe("Lurrus of the Dream-Den");
    expect(parsed.cards).toEqual([
      { name: "Sol Ring", quantity: 1 },
      { name: "Negate", quantity: 3, zone: "sideboard" },
      { name: "Counterspell", quantity: 2, zone: "maybeboard" },
    ]);
  });
});
