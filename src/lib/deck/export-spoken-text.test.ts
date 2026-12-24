/**
 * The deck written for a screen reader (I-24 slice 3, AC-24-100): headings by
 * zone with their copies, costs and symbols in words, the whole rules text,
 * and a plain statement wherever the deck does not hold a part of a card.
 */
import { describe, expect, it } from "vitest";
import { spokenTextExport } from "@/lib/deck/export";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import {
  FRENCH_SPOKEN_LABELS,
  SPOKEN_TEXT_V1,
} from "./exports/fixtures/spoken-text-v1";

function pageOf(deck: Deck, lang = "fr"): Document {
  const { content } = spokenTextExport(deck, { ...FRENCH_SPOKEN_LABELS, lang });
  return new DOMParser().parseFromString(content, "text/html");
}

function textsOf(page: Document, selector: string): string[] {
  return [...page.querySelectorAll(selector)].map(
    (element) => element.textContent ?? ""
  );
}

/** The zone headings of a deck, in reading order. */
function zoneHeadings(deck: Deck): string[] {
  return textsOf(pageOf(deck), "h2");
}

/** What is read for the only card of a deck, headings of its faces included. */
function readingOf(card: Partial<DeckCard>): string[] {
  return textsOf(
    pageOf(aDeck({ cards: [aDeckCard(card)] })),
    "section h4, section p"
  );
}

describe("spoken text export", () => {
  it("writes a Commander deck for a French reader", () => {
    const { input, labels, expected } = SPOKEN_TEXT_V1;

    expect(spokenTextExport(input, labels)).toEqual(expected);
  });

  it("heads every zone, the commanders first, with its number of copies", () => {
    const deck = aDeck({
      cards: [
        aDeckCard({ id: "c", name: "Negate", zone: "maybeboard" }),
        aDeckCard({ id: "s", name: "Duress", zone: "sideboard", quantity: 3 }),
        aDeckCard({ id: "m", name: "Island", quantity: 7 }),
      ],
      commander: aDeckCard({ id: "a", name: "Tymna the Weaver" }),
      partner: aDeckCard({ id: "b", name: "Thrasios, Triton Hero" }),
      companion: aDeckCard({ id: "l", name: "Lurrus of the Dream-Den" }),
    });

    expect(zoneHeadings(deck)).toEqual([
      "Commandant, 2 cartes",
      "Compagnon, 1 carte",
      "Deck principal, 7 cartes",
      "Réserve, 3 cartes",
      "À considérer, 1 carte",
    ]);
  });

  it("heads an Oathbreaker deck's command zone Oathbreaker", () => {
    const deck = aDeck({
      format: "oathbreaker",
      commander: aDeckCard({ name: "Sorin, Vengeful Bloodlord" }),
    });

    expect(zoneHeadings(deck)).toEqual(["Oathbreaker, 1 carte"]);
  });

  it("names a Duel Commander deck's format, under a commander heading", () => {
    const deck = aDeck({
      format: "duel",
      commander: aDeckCard({ name: "Talrand, Sky Summoner" }),
    });

    expect(zoneHeadings(deck)).toEqual(["Commandant, 1 carte"]);
    expect(spokenTextExport(deck, FRENCH_SPOKEN_LABELS).content).toContain(
      "Duel Commander"
    );
  });

  it("gives a Modern deck no commander heading, and says where a leftover one went", () => {
    const deck = aDeck({
      format: "modern",
      commander: aDeckCard({ id: "a", name: "Omnath, Locus of Creation" }),
      cards: [aDeckCard({ id: "m", name: "Lightning Bolt", quantity: 4 })],
    });

    expect(zoneHeadings(deck)).toEqual(["Deck principal, 5 cartes"]);
    expect(spokenTextExport(deck, FRENCH_SPOKEN_LABELS).notices).toEqual([
      {
        kind: "cardMoved",
        cardName: "Omnath, Locus of Creation",
        quantity: 1,
        from: "commandZone",
        to: "mainDeck",
      },
    ]);
  });

  it("reads a card once when two printings of it are in the same zone", () => {
    const deck = aDeck({
      cards: [
        aDeckCard({ id: "f1", name: "Forest", quantity: 2 }),
        aDeckCard({ id: "s", name: "Sol Ring" }),
        aDeckCard({ id: "f2", name: "Forest", quantity: 3 }),
      ],
    });

    expect(textsOf(pageOf(deck), "h3")).toEqual([
      "Forest, 5 exemplaires",
      "Sol Ring",
    ]);
  });

  it("reads the companion once when the sideboard holds it too", () => {
    const deck = aDeck({
      format: "modern",
      companion: aDeckCard({ id: "l", name: "Lurrus of the Dream-Den" }),
      cards: [
        aDeckCard({
          id: "s",
          name: "Lurrus of the Dream-Den",
          zone: "sideboard",
        }),
      ],
    });

    expect(zoneHeadings(deck)).toEqual(["Compagnon, 1 carte"]);
  });

  it("gives each line of the rules text its own paragraph", () => {
    const reading = readingOf({
      manaCost: "{1}",
      typeLine: "Artifact",
      oracleText: "{2}{W/P}, {T}: Draw a card.\n{Q}: Untap target land.",
    });

    expect(reading).toEqual([
      "Coût : 1",
      "Artifact",
      "2, Blanc ou 2 points de vie, Engager: Draw a card.",
      "Dégager: Untap target land.",
    ]);
  });

  it.each([
    ["{G/U/P}", "Vert ou Bleu ou 2 points de vie"],
    ["{2/W}", "2 ou Blanc"],
    ["{X}{C}{S}", "X, Incolore, Neige"],
    ["{E}{E}", "Énergie, Énergie"],
    ["{CHAOS}", "CHAOS"],
  ])("says %s in words inside the rules text", (symbols, words) => {
    const reading = readingOf({ oracleText: `Pay ${symbols}: Draw.` });

    expect(reading).toEqual([`Pay ${words}: Draw.`]);
  });

  it("keeps a brace that opens no symbol", () => {
    expect(readingOf({ oracleText: "Odd { text {} here" })).toEqual([
      "Odd { text {} here",
    ]);
  });

  it("reads both halves of a card whose two texts are stored", () => {
    const reading = readingOf({
      name: "Fire // Ice",
      manaCost: "{1}{R} // {1}{U}",
      typeLine: "Instant // Instant",
      oracleText:
        "Fire deals 2 damage divided as you choose. // Tap target permanent.\nDraw a card.",
    });

    expect(reading).toEqual([
      "Fire",
      "Coût : 1, Rouge",
      "Instant",
      "Fire deals 2 damage divided as you choose.",
      "Ice",
      "Coût : 1, Bleu",
      "Instant",
      "Tap target permanent.",
      "Draw a card.",
    ]);
  });

  it("says a back face lacks its text when the deck holds the front's alone", () => {
    const reading = readingOf({
      name: "Search for Azcanta // Azcanta, the Sunken Ruin",
      manaCost: "{1}{U}",
      typeLine: "Legendary Enchantment // Legendary Land",
      oracleText: "At the beginning of your upkeep, surveil 1.",
    });

    expect(reading).toEqual([
      "Search for Azcanta",
      "Coût : 1, Bleu",
      "Legendary Enchantment",
      "At the beginning of your upkeep, surveil 1.",
      "Azcanta, the Sunken Ruin",
      "Legendary Land",
      "Texte de règles absent.",
    ]);
  });

  it("gives a land's adventure the only cost the card has", () => {
    const reading = readingOf({
      name: "Lindblum, Industrial Regency // Mage Siege",
      manaCost: "{2}{R}",
      typeLine: "Land — Town // Instant — Adventure",
      oracleText: "This land enters tapped. // Create a token.",
    });

    expect(reading).toEqual([
      "Lindblum, Industrial Regency",
      "Land — Town",
      "This land enters tapped.",
      "Mage Siege",
      "Coût : 2, Rouge",
      "Instant — Adventure",
      "Create a token.",
    ]);
  });

  it("reads the cost of a back face the deck still holds", () => {
    const face = { imageUri: "", artCropUri: "", oracleText: "Draw a card." };
    const reading = readingOf({
      name: "Front // Back",
      manaCost: "{W}",
      typeLine: "Instant // Instant",
      oracleText: "Draw a card. // Draw a card.",
      cardFaces: [
        { ...face, name: "Front", manaCost: "{W}", typeLine: "Instant" },
        { ...face, name: "Back", manaCost: "{3}{U}", typeLine: "Instant" },
      ],
    });

    expect(reading).toContain("Coût : 3, Bleu");
    expect(reading).not.toContain("Coût absent.");
  });

  it("reads a reversible card, the same on both sides, once", () => {
    const reading = readingOf({
      name: "Sol Ring // Sol Ring",
      manaCost: "{1}",
      typeLine: "Artifact",
      oracleText: "{T}: Add {C}{C}.",
    });

    expect(reading).toEqual([
      "Coût : 1",
      "Artifact",
      "Engager: Add Incolore, Incolore.",
    ]);
  });

  it("says so when a card has no rules text or no power and toughness", () => {
    const reading = readingOf({
      name: "Grizzly Bears",
      manaCost: "{1}{G}",
      typeLine: "Creature — Bear",
      power: null,
      toughness: null,
    });

    expect(reading).toEqual([
      "Coût : 1, Vert",
      "Creature — Bear",
      "Force et endurance absentes.",
      "Texte de règles absent.",
    ]);
  });

  it("says so when the deck holds the power without the toughness", () => {
    const reading = readingOf({
      typeLine: "Creature — Bear",
      power: "2",
      toughness: null,
    });

    expect(reading).toContain("Force et endurance absentes.");
  });

  it("says that a deck without cards is empty", () => {
    const page = pageOf(aDeck({ name: "New", cards: [] }));

    expect(textsOf(page, "h2")).toEqual([]);
    expect(textsOf(page, "p")).toContain("Ce deck ne contient aucune carte.");
  });

  it("marks no change of language for an English reader", () => {
    const deck = aDeck({
      cards: [aDeckCard({ name: "Forest", oracleText: "({T}: Add {G}.)" })],
    });

    expect(pageOf(deck, "en").querySelectorAll("body [lang]")).toHaveLength(0);
  });
});
