import { describe, expect, it } from "vitest";
import { buildImportPreview } from "./import-preview";
import type { UrlImportResult } from "./url-import";
import type { ScryfallCard } from "@/lib/scryfall/types";

const result: UrlImportResult = {
  name: "Atraxa list",
  source: "moxfield",
  cards: [
    { name: "Atraxa, Praetors' Voice", quantity: 1, isCommander: true, isPartner: false, zone: "main" },
    { name: "Sol Ring", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
    { name: "Sol Ring", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
    { name: "Command Tower", quantity: 1, isCommander: false, isPartner: false, zone: "sideboard" },
  ],
  ignored: ["Missing Card"],
};

const foundCards: ScryfallCard[] = [
  { id: "atraxa", name: "Atraxa, Praetors' Voice", cmc: 4, type_line: "Legendary Creature", color_identity: ["W", "U", "B", "G"] },
  { id: "sol-ring", name: "Sol Ring", cmc: 1, type_line: "Artifact", color_identity: [] },
  { id: "command-tower", name: "Command Tower", cmc: 0, type_line: "Land", color_identity: [] },
];

describe("buildImportPreview", () => {
  it("warns when front-face and full names resolve to the same card", () => {
    const imported: UrlImportResult = {
      ...result, ignored: [], cards: [
        { name: "Fire", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
        { name: "Fire // Ice", quantity: 2, isCommander: false, isPartner: false, zone: "sideboard" },
      ],
    };
    const resolved: ScryfallCard[] = [{
      id: "fire-ice", name: "Fire // Ice", cmc: 2, type_line: "Instant", color_identity: ["R", "U"],
    }];
    const preview = buildImportPreview(imported, resolved);
    expect(preview.duplicateNames).toEqual(["Fire"]);
    expect(preview.ignoredNames).toEqual([]);
    expect(preview.zoneCounts).toEqual({ main: 1, sideboard: 2, maybeboard: 0 });
    expect(preview.totalQuantity).toBe(3);
  });

  it("reports each unresolved normalized name once, preserving its first spelling", () => {
    const imported: UrlImportResult = {
      ...result,
      ignored: ["Unknown Spell", "unknown  spell", "Mage's Secret"],
      cards: [
        { ...result.cards[1], name: " UNKNOWN SPELL " },
        { ...result.cards[1], name: "Mage\u2019s Secret", zone: "sideboard" },
        { ...result.cards[1], name: "Other Spell", zone: "maybeboard" },
        { ...result.cards[1], name: "other  spell", zone: "maybeboard" },
      ],
    };
    const preview = buildImportPreview(imported, []);
    expect(preview.ignoredNames).toEqual(["Unknown Spell", "Mage's Secret", "Other Spell"]);
  });

  it("counts the copies the import adds: a card not found adds none", () => {
    const imported: UrlImportResult = {
      ...result,
      cards: [
        ...result.cards,
        { ...result.cards[1], name: "Unknown Spell", quantity: 4 },
        { ...result.cards[1], name: "Other Spell", zone: "maybeboard" },
      ],
    };
    const preview = buildImportPreview(imported, foundCards);
    expect(preview.zoneCounts).toEqual({ main: 3, sideboard: 1, maybeboard: 0 });
    expect(preview.totalQuantity).toBe(4);
  });

  it("summarizes commanders, zones, quantities and duplicate decisions", () => {
    expect(buildImportPreview(result, foundCards)).toEqual({
      name: "Atraxa list",
      source: "moxfield",
      commanderNames: ["Atraxa, Praetors' Voice"],
      partnerNames: [],
      zoneCounts: { main: 3, sideboard: 1, maybeboard: 0 },
      totalQuantity: 4,
      duplicateNames: ["Sol Ring"],
      ignoredNames: ["Missing Card"],
      taggedLines: [],
    });
  });

  it("lists the cards whose site tags are left out, in the list's order", () => {
    const tagged: UrlImportResult = {
      ...result,
      cards: [
        { ...result.cards[0], tags: ["#Boss"] },
        { ...result.cards[1], tags: [] },
        { ...result.cards[3], tags: ["To buy"] },
      ],
    };
    expect(buildImportPreview(tagged, foundCards).taggedLines).toEqual([
      { name: "Atraxa, Praetors' Voice", tags: ["#Boss"] },
      { name: "Command Tower", tags: ["To buy"] },
    ]);
  });

  it("does not treat multiple copies as a duplicate decision", () => {
    const basicLand: UrlImportResult = {
      ...result,
      cards: [{ ...result.cards[1], quantity: 4 }],
      ignored: [],
    };
    expect(buildImportPreview(basicLand, foundCards).duplicateNames).toEqual([]);
  });

  it("warns when repeated card lines differ only in case or spacing", () => {
    const imported: UrlImportResult = {
      ...result,
      cards: [
        { ...result.cards[1], name: "Sol Ring" },
        { ...result.cards[1], name: "sol  ring", zone: "sideboard" },
      ],
    };

    expect(buildImportPreview(imported, foundCards).duplicateNames).toEqual(["Sol Ring"]);
  });

  it("warns when the commander is repeated in the main deck", () => {
    const imported: UrlImportResult = {
      ...result,
      cards: [
        result.cards[0],
        { ...result.cards[0], name: "atraxa, praetors' voice", isCommander: false },
      ],
    };

    expect(buildImportPreview(imported, foundCards).duplicateNames).toEqual([
      "Atraxa, Praetors' Voice",
    ]);
  });

  it("warns before confirmation about unresolved names without duplicating ignored cards", () => {
    const imported: UrlImportResult = {
      ...result,
      cards: [
        { name: "Fire", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
        { name: "Unknown Spell", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
        { name: "Unknown Spell", quantity: 1, isCommander: false, isPartner: false, zone: "sideboard" },
        { name: "Missing Card", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
      ],
    };
    const foundCards: ScryfallCard[] = [{
      id: "fire-ice", name: "Fire // Ice", cmc: 2, type_line: "Instant", color_identity: ["R", "U"],
    }];

    expect(buildImportPreview(imported, foundCards).ignoredNames).toEqual([
      "Missing Card", "Unknown Spell",
    ]);
  });
});
