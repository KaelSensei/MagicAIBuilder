/**
 * Each colour's current land sources in a Commander deck, and the tapped lands among them (I-58
 * requirements 3.5, lands only, and 3.6).
 */
import { describe, expect, it } from "vitest";

import type { ScryfallCard } from "@/lib/scryfall/types";

import { classifyRows } from "./classified-rows";
import {
  countColourLandSources,
  sourcesForDriver,
  type ColourLandSources,
} from "./colour-land-sources";
import {
  addedRow,
  EVOLVING_WILDS,
  FOREST,
  SHATTERSKULL_SMASHING,
} from "./fixtures/land-shape-cards";
import { LLANOWAR_ELVES } from "./fixtures/mana-base-deck";

/** A land as Scryfall's `/cards/collection` answer gives it, trimmed. */
function land(name: string, oracleText: string): ScryfallCard {
  return {
    id: `scry-${name}`,
    layout: "normal",
    name,
    type_line: "Land",
    mana_cost: "",
    cmc: 0,
    oracle_text: oracleText,
    color_identity: [],
  };
}

/** Oracle text read on Scryfall, 2026-12-20. */
const BAD_RIVER = land(
  "Bad River",
  "This land enters tapped.\n{T}, Sacrifice this land: Search your library for an Island or Swamp card, put it onto the battlefield, then shuffle."
);

const COMMAND_TOWER = land(
  "Command Tower",
  "{T}: Add one mana of any color in your commander's color identity."
);
const CITY_OF_BRASS = land(
  "City of Brass",
  "Whenever this land becomes tapped, it deals 1 damage to you.\n{T}: Add one mana of any color."
);
const EXOTIC_ORCHARD = land(
  "Exotic Orchard",
  "{T}: Add one mana of any color that a land an opponent controls could produce."
);
const THORNWOOD_FALLS = land(
  "Thornwood Falls",
  "This land enters tapped.\nWhen this land enters, you gain 1 life.\n{T}: Add {G} or {U}."
);

const SIMIC_GROWTH_CHAMBER = land(
  "Simic Growth Chamber",
  "This land enters tapped.\nWhen this land enters, return a land you control to its owner's hand.\n{T}: Add {G}{U}."
);
const LAKE_OF_THE_DEAD = land(
  "Lake of the Dead",
  "If this land would enter, sacrifice a Swamp instead. If you do, put this land onto the battlefield. If you don't, put it into its owner's graveyard.\n{T}: Add {B}.\n{T}, Sacrifice a Swamp: Add {B}{B}{B}{B}."
);
const RUPTURE_SPIRE = land(
  "Rupture Spire",
  "This land enters tapped.\nWhen this land enters, sacrifice it unless you pay {1}.\n{T}: Add one mana of any color."
);
const GATEWAY_PLAZA = land(
  "Gateway Plaza",
  "This land enters tapped.\nWhen this land enters, sacrifice it unless you pay {1}.\n{T}: Add one mana of any color."
);

describe("countColourLandSources (I-58 requirements 3.5, 3.6 and 3.8)", () => {
  it("counts each land copy that makes a colour, and names the ones that enter tapped", () => {
    const sources = countColourLandSources({
      rows: classifyRows([
        addedRow(FOREST, { quantity: 10 }),
        addedRow(THORNWOOD_FALLS, { quantity: 2 }),
        addedRow(LLANOWAR_ELVES),
      ]),
      identity: ["U", "G"],
      colours: ["U", "G"],
    });

    expect(sources.colours).toEqual([
      {
        colour: "U",
        lands: 2,
        tapped: 2,
        tappedNames: ["Thornwood Falls"],
        turnOne: 0,
      },
      {
        colour: "G",
        lands: 12,
        tapped: 2,
        tappedNames: ["Thornwood Falls"],
        turnOne: 10,
      },
    ]);
  });

  it("counts a land of the commander's identity in its colours only, and one of any colour in every colour", () => {
    const sources = countColourLandSources({
      rows: classifyRows([addedRow(COMMAND_TOWER), addedRow(CITY_OF_BRASS)]),
      identity: ["G"],
      colours: ["U", "G"],
    });

    expect(sources.colours.map(({ colour, lands }) => [colour, lands])).toEqual(
      [
        ["U", 1],
        ["G", 2],
      ]
    );
  });

  it("counts a fetch land that enters tapped from turn 2, and leaves a spell that can be a land to its weight", () => {
    const sources = countColourLandSources({
      rows: classifyRows([
        addedRow(EVOLVING_WILDS),
        addedRow(SHATTERSKULL_SMASHING),
      ]),
      identity: ["R", "G"],
      colours: ["R"],
    });

    expect(sources.colours).toEqual([
      {
        colour: "R",
        lands: 1,
        tapped: 1,
        tappedNames: ["Evolving Wilds"],
        turnOne: 0,
      },
    ]);
  });

  it("counts a fetch land that enters tapped itself from turn 2, though the land it finds enters untapped", () => {
    const sources = countColourLandSources({
      rows: classifyRows([
        addedRow(BAD_RIVER),
        addedRow(FOREST, { quantity: 10 }),
      ]),
      identity: ["U", "B", "G"],
      colours: ["U"],
    });

    expect(sources.colours).toEqual([
      {
        colour: "U",
        lands: 1,
        tapped: 1,
        tappedNames: ["Bad River"],
        turnOne: 0,
      },
    ]);
  });

  it("names a land whose colours depend on the opponents as not checked, and counts it nowhere", () => {
    const sources = countColourLandSources({
      rows: classifyRows([addedRow(EXOTIC_ORCHARD)]),
      identity: ["G"],
      colours: ["G"],
    });

    expect(sources).toEqual({
      colours: [
        { colour: "G", lands: 0, tapped: 0, tappedNames: [], turnOne: 0 },
      ],
      notChecked: ["Exotic Orchard"],
      notFirst: [],
    });
  });

  it("leaves an untapped land that cannot be the first land out of turn 1, and keeps it a source", () => {
    const sources = countColourLandSources({
      rows: classifyRows([
        addedRow(CITY_OF_BRASS, { quantity: 10 }),
        addedRow(LAKE_OF_THE_DEAD),
      ]),
      identity: ["B"],
      colours: ["B"],
    });

    expect(sources.colours).toEqual([
      { colour: "B", lands: 11, tapped: 0, tappedNames: [], turnOne: 10 },
    ]);
  });

  it("takes a tapped land that cannot be the first land out of turn 1 once, not twice", () => {
    const sources = countColourLandSources({
      rows: classifyRows([
        addedRow(FOREST, { quantity: 10 }),
        addedRow(SIMIC_GROWTH_CHAMBER),
      ]),
      identity: ["U", "G"],
      colours: ["G"],
    });

    expect(sources.colours.map(({ turnOne }) => turnOne)).toEqual([10]);
  });

  it("names the lands that cannot be the first land under their class, whatever colours they make", () => {
    const sources = countColourLandSources({
      rows: classifyRows([
        addedRow(RUPTURE_SPIRE),
        addedRow(LAKE_OF_THE_DEAD),
        addedRow(GATEWAY_PLAZA),
        addedRow(FOREST, { quantity: 10 }),
        addedRow(SIMIC_GROWTH_CHAMBER),
      ]),
      identity: ["R"],
      colours: ["R"],
    });

    expect(sources.notFirst).toEqual([
      { blocker: "returns-a-land", names: ["Simic Growth Chamber"] },
      { blocker: "sacrifices-a-land", names: ["Lake of the Dead"] },
      { blocker: "pays-to-stay", names: ["Gateway Plaza", "Rupture Spire"] },
    ]);
  });

  it("names only the lands that depend on the opponents as not checked", () => {
    const sources = countColourLandSources({
      rows: classifyRows([addedRow(EXOTIC_ORCHARD), addedRow(FOREST)]),
      identity: ["G"],
      colours: ["G"],
    });

    expect(sources.notChecked).toEqual(["Exotic Orchard"]);
  });
});

describe("sourcesForDriver (I-58 requirements 3.6 and 3.8)", () => {
  const twelveWithTwoTapped: ColourLandSources = {
    colour: "G",
    lands: 12,
    tapped: 2,
    tappedNames: ["Thornwood Falls"],
    turnOne: 9,
  };

  it("counts only the lands that can pay on turn 1 for a one-mana driver", () => {
    expect(sourcesForDriver(twelveWithTwoTapped, 1)).toEqual({
      kind: "turn-one-only",
      turnOne: 9,
      lands: 12,
    });
  });

  it("counts every land, tapped ones from turn 2, for a driver of two mana or more", () => {
    expect(sourcesForDriver(twelveWithTwoTapped, 2)).toEqual({
      kind: "all",
      lands: 12,
    });
  });
});
