/**
 * The deck as text (I-37 requirement 2.6): which cards the Text view, its copy
 * and its printed page hold, under which headings, and that our own import reads
 * the copy back with the same cards and counts.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { deckText, deckTextToCopy, type DeckTextPart } from "./deck-text";
import { filterCardGroups } from "./deck-view-filter";
import { parseTextDecklist } from "./import";
import { DEFAULT_SORT_PREFERENCE, groupCards } from "./sort";
import type { Deck, DeckCard } from "./types";

/** A card whose id is its name. */
function row(name: string, overrides: Partial<DeckCard> = {}): DeckCard {
  return aDeckCard({ id: name, name, ...overrides });
}

const THRASIOS = row("Thrasios, Triton Hero", { category: "commander" });
const TYMNA = row("Tymna the Weaver", { category: "commander" });
const LURRUS = row("Lurrus of the Dream-Den", { category: "companion" });
const FOREST = row("Forest", { category: "land", quantity: 8 });
const SOL_RING = row("Sol Ring", { category: "artifact", cmc: 1 });
const FIRE_ICE = row("Fire // Ice", { category: "instant", cmc: 4 });
const NEGATE = row("Negate", { zone: "sideboard", quantity: 2, cmc: 2 });
const DUTY = row("Duty // Decree", { zone: "sideboard", cmc: 1 });
const MAYBE = row("Opt", { zone: "maybeboard" });

/** A deck with a card in every place it can hold one. */
const FULL = aDeck({
  commander: THRASIOS,
  partner: TYMNA,
  companion: LURRUS,
  cards: [FOREST, SOL_RING, NEGATE, FIRE_ICE, DUTY, MAYBE],
});

/** The deck's text, its main deck grouped by type, or what `matches` keeps of it. */
function textOf(
  deck: Deck,
  matches?: (card: DeckCard) => boolean
): readonly DeckTextPart[] {
  const main = deck.cards.filter((card) => card.zone === "main");
  const groups = groupCards(main, "type");
  return deckText({
    deck,
    groups: matches ? filterCardGroups(groups, matches) : groups,
    matches,
    sort: DEFAULT_SORT_PREFERENCE,
  });
}

/** Each part as "kind: copies name, copies name". */
function outline(parts: readonly DeckTextPart[]): readonly string[] {
  return parts.map(({ kind, group }) => {
    const cards = group.cards.map((card) => `${card.quantity} ${card.name}`);
    return `${kind}: ${cards.join(", ")}`;
  });
}

describe("deckText", () => {
  it("holds the command zone, the companion, the groups, then the Sideboard, sorted", () => {
    expect(outline(textOf(FULL))).toEqual([
      "commander: 1 Thrasios, Triton Hero, 1 Tymna the Weaver",
      "companion: 1 Lurrus of the Dream-Den",
      "group: 8 Forest",
      "group: 1 Sol Ring",
      "group: 1 Fire // Ice",
      "sideboard: 1 Duty // Decree, 2 Negate",
    ]);
  });

  it("has no heading without a card under it", () => {
    expect(outline(textOf(aDeck({ cards: [FOREST] })))).toEqual([
      "group: 8 Forest",
    ]);
    expect(textOf(aDeck())).toEqual([]);
  });

  it("names the command zone of an Oathbreaker deck by its own word", () => {
    const deck = aDeck({ format: "oathbreaker", commander: THRASIOS });

    expect(outline(textOf(deck))).toEqual([
      "oathbreaker: 1 Thrasios, Triton Hero",
    ]);
  });

  it("puts a commander left in a format without one in the main deck (CR 903.3)", () => {
    const deck = aDeck({ format: "modern", commander: THRASIOS });

    expect(outline(textOf(deck))).toEqual([
      "mainDeck: 1 Thrasios, Triton Hero",
    ]);
  });

  it("keeps what the filter keeps, everywhere, and how many cards each part has", () => {
    const parts = textOf(FULL, (card) => /Tymna|Forest|Negate/.test(card.name));

    expect(outline(parts)).toEqual([
      "commander: 1 Tymna the Weaver",
      "group: 8 Forest",
      "sideboard: 2 Negate",
    ]);
    expect(parts.map(({ group }) => group.allCards?.length)).toEqual([2, 1, 2]);
  });
});

/** The copy as our import reads it: every card, by place, with its copies. */
function readBack(text: string) {
  const { errors, cards, commander, partner, companion } =
    parseTextDecklist(text);
  expect(errors).toEqual([]);
  return {
    commander,
    partner,
    companion,
    cards: cards.map(
      ({ quantity, name, zone = "main" }) => `${zone}: ${quantity} ${name}`
    ),
  };
}

describe("deckTextToCopy, read back by our import", () => {
  it("gives the same cards and counts, in the same places", () => {
    expect(readBack(deckTextToCopy(FULL, textOf(FULL)))).toEqual({
      commander: "Thrasios, Triton Hero",
      partner: "Tymna the Weaver",
      companion: "Lurrus of the Dream-Den",
      cards: [
        "main: 8 Forest",
        "main: 1 Sol Ring",
        "main: 1 Fire // Ice",
        "sideboard: 1 Duty // Decree",
        "sideboard: 2 Negate",
      ],
    });
  });

  it("gives only the cards the filter keeps, a partner alone still as a partner", () => {
    const parts = textOf(FULL, (card) => /Tymna|Negate/.test(card.name));

    expect(readBack(deckTextToCopy(FULL, parts))).toEqual({
      commander: null,
      partner: "Tymna the Weaver",
      companion: null,
      cards: ["sideboard: 2 Negate"],
    });
  });

  it("gives a commander left in a Modern deck as one of its cards", () => {
    const deck = aDeck({
      format: "modern",
      commander: THRASIOS,
      cards: [FOREST],
    });

    expect(readBack(deckTextToCopy(deck, textOf(deck)))).toEqual({
      commander: null,
      partner: null,
      companion: null,
      cards: ["main: 1 Thrasios, Triton Hero", "main: 8 Forest"],
    });
  });

  it.each([
    "Borrowing 100,000 Arrows",
    "Jötun Grunt",
    "Urza's Saga",
    "+2 Mace",
    "1996 World Champion",
    "Question Elemental?",
    "Commander's Sphere",
  ])("keeps the name %s whole", (name) => {
    const deck = aDeck({ cards: [row(name, { quantity: 3 })] });

    expect(readBack(deckTextToCopy(deck, textOf(deck))).cards).toEqual([
      `main: 3 ${name}`,
    ]);
  });
});
