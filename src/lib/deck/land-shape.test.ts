import { describe, expect, it } from "vitest";

import { aDeckCard } from "@/test/builders/card";

import {
  addedRow,
  BRIGHTCLIMB_PATHWAY,
  COMMAND_TOWER_REVERSIBLE,
  EVOLVING_WILDS,
  FOREST,
  KAZUULS_FURY,
  savedRow,
  SHATTERSKULL_SMASHING,
  TREASURE_MAP,
  VALKI_GOD_OF_LIES,
} from "./fixtures/land-shape-cards";
import { landShapeOf } from "./land-shape";

describe("landShapeOf, the one land definition (I-58 requirement 2.7)", () => {
  it("counts a basic land as a full land", () => {
    expect(landShapeOf(addedRow(FOREST))).toEqual({
      kind: "land",
      landShare: 1,
    });
  });

  it("counts a nonbasic land as a full land, even filed under Ramp", () => {
    expect(landShapeOf(addedRow(EVOLVING_WILDS, { category: "ramp" }))).toEqual(
      { kind: "land", landShare: 1 }
    );
  });

  it("counts a land on both faces as a full land", () => {
    expect(landShapeOf(addedRow(BRIGHTCLIMB_PATHWAY)).kind).toBe("land");
  });

  it("counts a reversible land as a full land when added and once its saved deck is reloaded", () => {
    // Scryfall sends no card-level type line for a reversible card, so a row saved before
    // 2026-12-20 stores "".
    expect(landShapeOf(addedRow(COMMAND_TOWER_REVERSIBLE)).kind).toBe("land");
    expect(landShapeOf(savedRow(COMMAND_TOWER_REVERSIBLE)).kind).toBe("land");
  });

  it("keeps the category of a saved row whose type line was not stored", () => {
    const row = aDeckCard({
      name: "Command Tower // Command Tower",
      typeLine: "",
      category: "ramp",
    });

    expect(landShapeOf(row).kind).toBe("spell");
  });

  it("counts a non-mythic modal card with a land back as a spell that can be a land, at 0.38", () => {
    expect(landShapeOf(addedRow(KAZUULS_FURY), "non-mythic")).toEqual({
      kind: "spell-that-can-be-a-land",
      landShare: 0.38,
      rarity: "non-mythic",
    });
  });

  it("counts a mythic modal card with a land back as a spell that can be a land, at 0.74", () => {
    expect(landShapeOf(addedRow(SHATTERSKULL_SMASHING), "mythic")).toEqual({
      kind: "spell-that-can-be-a-land",
      landShare: 0.74,
      rarity: "mythic",
    });
  });

  it("counts a modal card of unknown rarity at the non-mythic weight and says the rarity is unknown", () => {
    expect(landShapeOf(savedRow(SHATTERSKULL_SMASHING))).toEqual({
      kind: "spell-that-can-be-a-land",
      landShare: 0.38,
      rarity: "unknown",
    });
  });

  it("counts a card that transforms into a land as a spell when it is added", () => {
    expect(landShapeOf(addedRow(TREASURE_MAP))).toEqual({
      kind: "spell",
      landShare: 0,
    });
  });

  it("counts a card that transforms into a land as a spell once its saved deck is reloaded", () => {
    expect(landShapeOf(savedRow(TREASURE_MAP)).kind).toBe("spell");
  });

  it("reads a card by the layout its row kept before its rules text, so a transforming card stays a spell with no text stored", () => {
    // Without the layout, an empty front text would read as modal.
    const withoutText = addedRow(TREASURE_MAP, {
      oracleText: "",
      cardFaces: undefined,
    });

    expect(withoutText.layout).toBe("transform");
    expect(landShapeOf(withoutText).kind).toBe("spell");
  });

  it("counts a modal card with no land face as a spell", () => {
    expect(landShapeOf(addedRow(VALKI_GOD_OF_LIES)).kind).toBe("spell");
  });

  it("reads a saved row whose type line holds Land on its back face only as a spell that can be a land", () => {
    const row = aDeckCard({
      name: "Bala Ged Recovery // Bala Ged Sanctuary",
      typeLine: "Sorcery // Land",
      oracleText:
        "Return target permanent card from your graveyard to your hand.",
    });

    expect(landShapeOf(row).kind).toBe("spell-that-can-be-a-land");
  });

  it("counts a spell filed under Lands as a spell", () => {
    const row = aDeckCard({
      name: "Lightning Bolt",
      typeLine: "Instant",
      category: "land",
    });

    expect(landShapeOf(row)).toEqual({ kind: "spell", landShare: 0 });
  });

  it("counts a land creature as a full land, whatever its other card types", () => {
    const row = aDeckCard({
      name: "Dryad Arbor",
      typeLine: "Land Creature — Forest Dryad",
      category: "creature",
    });

    expect(landShapeOf(row).kind).toBe("land");
  });
});
