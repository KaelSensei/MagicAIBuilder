/**
 * The library as the player reads it when they search it (I-07, US-07-14-01): one line per card
 * name in alphabetical order, the cards with a basic land type apart, and nothing that tells the
 * order of the library.
 */
import { describe, expect, it } from "vitest";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { cardIdsToTake, listLibrary, type LibraryEntry } from "./library-list";

const aCard = (id: string, name: string, typeLine = "Artifact"): DeckCard =>
  aDeckCard({ id, name, typeLine });

const names = (entries: readonly LibraryEntry[]): string[] =>
  entries.map((entry) => entry.name);

const asPrinted = (card: DeckCard): string => card.name;

const list = (library: readonly DeckCard[]) =>
  listLibrary(library, { nameOf: asPrinted, locale: "en" });

describe("listLibrary", () => {
  it("lists the cards by name, whatever their order in the library", () => {
    const { otherCards } = list([
      aCard("1", "Sol Ring"),
      aCard("2", "arcane Signet"),
      aCard("3", "Mind Stone"),
    ]);

    expect(names(otherCards)).toEqual([
      "arcane Signet",
      "Mind Stone",
      "Sol Ring",
    ]);
  });

  it("sorts by the name the player reads, in their language", () => {
    const french = new Map([
      ["Everflowing Chalice", "Zone inépuisable"],
      ["Sol Ring", "Épée solaire"],
      ["Fellwar Stone", "Fragment"],
    ]);

    const { otherCards } = listLibrary(
      [
        aCard("1", "Everflowing Chalice"),
        aCard("2", "Fellwar Stone"),
        aCard("3", "Sol Ring"),
      ],
      { nameOf: (card) => french.get(card.name) ?? card.name, locale: "fr" }
    );

    expect(names(otherCards)).toEqual([
      "Épée solaire",
      "Fragment",
      "Zone inépuisable",
    ]);
    expect(otherCards.map((entry) => entry.cardName)).toEqual([
      "Sol Ring",
      "Fellwar Stone",
      "Everflowing Chalice",
    ]);
  });

  it("sets the cards with a basic land type apart, basic or not (CR 305.6)", () => {
    const { basicLandTypes, otherCards } = list([
      aCard("1", "Wastes", "Basic Land"),
      aCard("2", "Snow-Covered Forest", "Basic Snow Land — Forest"),
      aCard("3", "Command Tower", "Land"),
      aCard("4", "Breeding Pool", "Land — Forest Island"),
    ]);

    expect(names(basicLandTypes)).toEqual([
      "Breeding Pool",
      "Snow-Covered Forest",
    ]);
    expect(names(otherCards)).toEqual(["Command Tower", "Wastes"]);
  });

  it("puts the copies of a card on one line, top copy first", () => {
    const { basicLandTypes } = list([
      aCard("forest#2", "Forest", "Basic Land — Forest"),
      aCard("ring", "Sol Ring"),
      aCard("forest", "Forest", "Basic Land — Forest"),
    ]);

    expect(basicLandTypes).toEqual([
      { cardName: "Forest", name: "Forest", cardIds: ["forest#2", "forest"] },
    ]);
  });

  it("gives two empty sections for an empty library", () => {
    expect(list([])).toEqual({ basicLandTypes: [], otherCards: [] });
  });
});

describe("cardIdsToTake", () => {
  const entries: readonly LibraryEntry[] = [
    { cardName: "Forest", name: "Forêt", cardIds: ["f1", "f2", "f3"] },
    { cardName: "Sol Ring", name: "Anneau solaire", cardIds: ["ring"] },
    { cardName: "Mind Stone", name: "Pierre d'esprit", cardIds: ["stone"] },
  ];

  it("takes as many copies as chosen of each card, in the order chosen", () => {
    const chosen = new Map([
      ["Sol Ring", 1],
      ["Forest", 2],
    ]);

    expect(cardIdsToTake(entries, chosen)).toEqual(["ring", "f1", "f2"]);
  });

  it("takes nothing for a card that is no longer in the library", () => {
    expect(cardIdsToTake(entries, new Map([["Counterspell", 1]]))).toEqual([]);
  });
});
