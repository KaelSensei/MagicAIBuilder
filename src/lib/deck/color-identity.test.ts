import { describe, expect, it } from "vitest";
import type { Deck, DeckCard } from "./types";
import { getColorIdentityViolations, isCompanionOutsideColorIdentity } from "./color-identity";
import type { DeckFormat } from "./formats";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";

function makeDeckCard(overrides: Partial<DeckCard>): DeckCard {
  return aDeckCard({ id: "c1", ...overrides });
}

function makeDeck(overrides: Partial<Deck> = {}): Deck {
  return aDeck({
    name: "Test",
    commander: makeDeckCard({ id: "cmd", name: "Cmd", category: "commander", colorIdentity: ["G", "U"] }),
    targetBracket: 2,
    ...overrides,
  });
}

// CR 903.5c is a Commander deck construction rule. Brawl (CR 903.12) and Oathbreaker keep it; the
// constructed formats have no such rule, whatever commander a deck switched there still holds.
describe("the colour identity rule by format", () => {
  const redCard = makeDeckCard({ id: "bolt", name: "Lightning Bolt", colorIdentity: ["R"] });
  const deckIn = (format: DeckFormat) =>
    makeDeck({
      format,
      cards: [redCard],
      companion: makeDeckCard({ id: "comp", name: "Lurrus", colorIdentity: ["W", "B"] }),
    });

  it.each<DeckFormat>(["standard", "pioneer", "modern", "legacy", "vintage", "pauper"])(
    "finds nothing outside the commander's colours in %s",
    (format) => {
      expect(getColorIdentityViolations(deckIn(format))).toEqual([]);
      expect(isCompanionOutsideColorIdentity(deckIn(format))).toBe(false);
    }
  );

  it.each<DeckFormat>(["commander", "brawl", "oathbreaker"])(
    "still finds the cards and the companion outside them in %s",
    (format) => {
      expect(getColorIdentityViolations(deckIn(format))).toEqual([
        { cardId: "bolt", cardName: "Lightning Bolt" },
      ]);
      expect(isCompanionOutsideColorIdentity(deckIn(format))).toBe(true);
    }
  );
});

describe("getColorIdentityViolations", () => {
  it("returns empty when commander is not set", () => {
    const deck = makeDeck({ commander: null });
    deck.cards = [makeDeckCard({ id: "x", name: "Lightning Bolt", colorIdentity: ["R"] })];
    expect(getColorIdentityViolations(deck)).toEqual([]);
  });

  it("flags main cards outside commander+partner identity", () => {
    const deck = makeDeck();
    deck.cards = [
      makeDeckCard({ id: "ok", name: "Simic Card", colorIdentity: ["G"] }),
      makeDeckCard({ id: "bad", name: "Lightning Bolt", colorIdentity: ["R"] }),
    ];
    const v = getColorIdentityViolations(deck);
    expect(v.map((x) => x.cardName)).toEqual(["Lightning Bolt"]);
    expect(v[0]?.cardId).toBe("bad");
  });

  it("orders main violations by name then ID regardless of deck card order", () => {
    const cards = [
      makeDeckCard({ id: "z", name: "Bolt", colorIdentity: ["R"] }),
      makeDeckCard({ id: "b", name: "Abrade", colorIdentity: ["R"] }),
      makeDeckCard({ id: "a", name: "Abrade", colorIdentity: ["R"] }),
      makeDeckCard({ id: "side", name: "Aardvark", colorIdentity: ["R"], zone: "sideboard" }),
    ];
    const expected = [
      { cardId: "a", cardName: "Abrade" },
      { cardId: "b", cardName: "Abrade" },
      { cardId: "z", cardName: "Bolt" },
    ];

    expect(getColorIdentityViolations(makeDeck({ cards }))).toEqual(expected);
    expect(getColorIdentityViolations(makeDeck({ cards: [...cards].reverse() }))).toEqual(expected);
  });

  it("includes partner identity in allowed colors", () => {
    const deck = makeDeck({
      partner: makeDeckCard({
        id: "prt",
        name: "Partner",
        category: "commander",
        colorIdentity: ["R"],
      }),
    });
    deck.cards = [makeDeckCard({ id: "ok", name: "Red Card", colorIdentity: ["R"] })];
    expect(getColorIdentityViolations(deck)).toEqual([]);
  });
});

describe("isCompanionOutsideColorIdentity", () => {
  it("returns false when there is no commander", () => {
    const deck = makeDeck({
      commander: null,
      companion: makeDeckCard({ id: "comp", name: "Lurrus", colorIdentity: ["W", "B"] }),
    });
    expect(isCompanionOutsideColorIdentity(deck)).toBe(false);
  });

  it("returns false when there is no companion", () => {
    const deck = makeDeck({ companion: null });
    expect(isCompanionOutsideColorIdentity(deck)).toBe(false);
  });

  it("returns false when companion is within commander identity", () => {
    const deck = makeDeck({
      commander: makeDeckCard({ id: "cmd", name: "Cmd", category: "commander", colorIdentity: ["G", "U", "W"] }),
      companion: makeDeckCard({ id: "comp", name: "Companion", colorIdentity: ["G", "W"] }),
    });
    expect(isCompanionOutsideColorIdentity(deck)).toBe(false);
  });

  it("returns true when companion has colors outside commander identity", () => {
    const deck = makeDeck({
      commander: makeDeckCard({ id: "cmd", name: "Cmd", category: "commander", colorIdentity: ["G", "U"] }),
      companion: makeDeckCard({ id: "comp", name: "Lurrus", colorIdentity: ["W", "B"] }),
    });
    expect(isCompanionOutsideColorIdentity(deck)).toBe(true);
  });

  it("includes partner identity when checking companion", () => {
    const deck = makeDeck({
      commander: makeDeckCard({ id: "cmd", name: "Cmd", category: "commander", colorIdentity: ["G"] }),
      partner: makeDeckCard({ id: "prt", name: "Partner", category: "commander", colorIdentity: ["W"] }),
      companion: makeDeckCard({ id: "comp", name: "Companion", colorIdentity: ["G", "W"] }),
    });
    expect(isCompanionOutsideColorIdentity(deck)).toBe(false);
  });

  it("returns false for colorless companion with any commander", () => {
    const deck = makeDeck({
      companion: makeDeckCard({ id: "comp", name: "Colorless Comp", colorIdentity: [] }),
    });
    expect(isCompanionOutsideColorIdentity(deck)).toBe(false);
  });
});

