/**
 * Each colour's current land sources in a Commander deck, and the tapped lands among them (I-58
 * requirements 3.5, lands only, and 3.6).
 */
import { describe, expect, it } from "vitest";

import type { ScryfallCard } from "@/lib/scryfall/types";

import {
  classifyRows,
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

describe("countColourLandSources (I-58 requirements 3.5 and 3.6)", () => {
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
      { colour: "U", lands: 2, tapped: 2, tappedNames: ["Thornwood Falls"] },
      { colour: "G", lands: 12, tapped: 2, tappedNames: ["Thornwood Falls"] },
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
      { colour: "R", lands: 1, tapped: 1, tappedNames: ["Evolving Wilds"] },
    ]);
  });

  it("names a land whose colours depend on the opponents as not checked, and counts it nowhere", () => {
    const sources = countColourLandSources({
      rows: classifyRows([addedRow(EXOTIC_ORCHARD)]),
      identity: ["G"],
      colours: ["G"],
    });

    expect(sources).toEqual({
      colours: [{ colour: "G", lands: 0, tapped: 0, tappedNames: [] }],
      notChecked: ["Exotic Orchard"],
    });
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

describe("sourcesForDriver (I-58 requirement 3.6)", () => {
  const twelveWithTwoTapped: ColourLandSources = {
    colour: "G",
    lands: 12,
    tapped: 2,
    tappedNames: ["Thornwood Falls"],
  };

  it("counts only the untapped lands for a one-mana driver", () => {
    expect(sourcesForDriver(twelveWithTwoTapped, 1)).toEqual({
      kind: "untapped-only",
      untapped: 10,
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
