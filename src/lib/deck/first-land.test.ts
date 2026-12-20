import { describe, expect, it } from "vitest";

import { makeDeckCard } from "@/lib/deck/store-factories";
import type { ScryfallCard } from "@/lib/scryfall/types";

import { SHATTERSKULL_SMASHING } from "./fixtures/land-shape-cards";
import { firstLandBlockerOf } from "./first-land";

/**
 * A one-faced card with Scryfall's Oracle wording, read 2026-12-15
 * (https://api.scryfall.com/cards/named?exact=<name>).
 */
function card(
  name: string,
  typeLine: string,
  oracleText: string
): ScryfallCard {
  return {
    id: `00000000-0000-4000-8000-${String(name.length).padStart(12, "0")}`,
    name,
    type_line: typeLine,
    oracle_text: oracleText,
    cmc: 0,
    color_identity: [],
  };
}

const row = (scryfall: ScryfallCard) => makeDeckCard(scryfall);

describe("firstLandBlockerOf, a land that cannot be the first land (I-58 requirement 3.8)", () => {
  it("names a bounce land, which returns a land to hand", () => {
    const simicGrowthChamber = card(
      "Simic Growth Chamber",
      "Land",
      "This land enters tapped.\nWhen this land enters, return a land you control to its owner's hand.\n{T}: Add {G}{U}."
    );
    expect(firstLandBlockerOf(row(simicGrowthChamber))).toBe("returns-a-land");
  });

  it("names a land that returns an untapped land of a basic type as a bounce land", () => {
    const dormantVolcano = card(
      "Dormant Volcano",
      "Land",
      "This land enters tapped.\nWhen this land enters, sacrifice it unless you return an untapped Mountain you control to its owner's hand.\n{T}: Add {C}{R}."
    );
    expect(firstLandBlockerOf(row(dormantVolcano))).toBe("returns-a-land");
  });

  it("names a Lair, which returns a non-Lair land to stay, as a bounce land", () => {
    const crosissCatacombs = card(
      "Crosis's Catacombs",
      "Land — Lair",
      "When this land enters, sacrifice it unless you return a non-Lair land you control to its owner's hand.\n{T}: Add {U}, {B}, or {R}."
    );
    expect(firstLandBlockerOf(row(crosissCatacombs))).toBe("returns-a-land");
  });

  it("names a land whose enters trigger sacrifices lands, itself when it is alone", () => {
    const lotusField = card(
      "Lotus Field",
      "Land",
      "Hexproof\nThis land enters tapped.\nWhen this land enters, sacrifice two lands.\n{T}: Add three mana of any one color."
    );
    const glacialChasm = card(
      "Glacial Chasm",
      "Land",
      "Cumulative upkeep—Pay 2 life.\nWhen this land enters, sacrifice a land.\nCreatures you control can't attack.\nPrevent all damage that would be dealt to you."
    );
    expect(firstLandBlockerOf(row(lotusField))).toBe("sacrifices-a-land");
    expect(firstLandBlockerOf(row(glacialChasm))).toBe("sacrifices-a-land");
  });

  it("names nothing for a land that sacrifices only itself to find another", () => {
    const brokersHideout = card(
      "Brokers Hideout",
      "Land",
      "When this land enters, sacrifice it. When you do, search your library for a basic Forest, Plains, or Island card, put it onto the battlefield tapped, then shuffle and you gain 1 life."
    );
    expect(firstLandBlockerOf(row(brokersHideout))).toBeNull();
  });

  it("names a land that sacrifices a land as it enters", () => {
    const lakeOfTheDead = card(
      "Lake of the Dead",
      "Land",
      "If this land would enter, sacrifice a Swamp instead. If you do, put this land onto the battlefield. If you don't, put it into its owner's graveyard.\n{T}: Add {B}.\n{T}, Sacrifice a Swamp: Add {B}{B}{B}{B}."
    );
    expect(firstLandBlockerOf(row(lakeOfTheDead))).toBe("sacrifices-a-land");
  });

  it("names a land that sacrifices two untapped lands as it enters", () => {
    const lotusVale = card(
      "Lotus Vale",
      "Land",
      "If this land would enter, sacrifice two untapped lands instead. If you do, put this land onto the battlefield. If you don't, put it into its owner's graveyard.\n{T}: Add three mana of any one color."
    );
    expect(firstLandBlockerOf(row(lotusVale))).toBe("sacrifices-a-land");
  });

  it("names a land that requires a mana payment to stay", () => {
    const ruptureSpire = card(
      "Rupture Spire",
      "Land",
      "This land enters tapped.\nWhen this land enters, sacrifice it unless you pay {1}.\n{T}: Add one mana of any color."
    );
    expect(firstLandBlockerOf(row(ruptureSpire))).toBe("pays-to-stay");
  });

  it("names nothing for a land that can be the first land, tapped or not", () => {
    const commandTower = card(
      "Command Tower",
      "Land",
      "{T}: Add one mana of any color in your commander's color identity."
    );
    const forest = card("Forest", "Basic Land — Forest", "({T}: Add {G}.)");
    expect(firstLandBlockerOf(row(commandTower))).toBeNull();
    expect(firstLandBlockerOf(row(forest))).toBeNull();
  });

  it("names nothing for a spell, even one whose text returns a land to hand", () => {
    const boomerang = card(
      "Boomerang",
      "Instant",
      "Return target permanent to its owner's hand."
    );
    const meloku = card(
      "Meloku the Clouded Mirror",
      "Legendary Creature — Moonfolk Wizard",
      "Flying\n{1}, Return a land you control to its owner's hand: Create a 1/1 blue Spirit creature token with flying."
    );
    expect(firstLandBlockerOf(row(boomerang))).toBeNull();
    expect(firstLandBlockerOf(row(meloku))).toBeNull();
  });

  it("names nothing for a spell that can be a land", () => {
    expect(firstLandBlockerOf(row(SHATTERSKULL_SMASHING))).toBeNull();
  });
});
