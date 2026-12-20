/**
 * A deck row read back from the server tells the same card as the row just added: a double-faced
 * card keeps the text of its back (CR 712.1), and a card whose two parts are printed on one side
 * (CR 709, 710, 716, 723) has no back to turn over.
 */
import { describe, expect, it } from "vitest";

import { facesOf } from "@/lib/deck-lab/card-faces";
import { classifyCard } from "@/lib/deck-lab/classify-card";

import {
  addedRow,
  BRIGHTCLIMB_PATHWAY,
  COMMAND_TOWER_REVERSIBLE,
  KAZUULS_FURY,
  savedRow,
  SHATTERSKULL_SMASHING,
  TREASURE_MAP,
  VALKI_GOD_OF_LIES,
} from "./fixtures/land-shape-cards";
import {
  ADVENTUROUS_EATER,
  BONECRUSHER_GIANT,
  BUDOKA_GARDENER,
  CUT_RIBBONS,
  MIDGAR,
} from "./fixtures/two-part-cards";
import { buildTokenLibrary } from "./token-library";

/** One side of the reversible Garruk Wildspeaker, as Scryfall sends it: both sides are alike. */
const GARRUK = {
  name: "Garruk Wildspeaker",
  mana_cost: "{2}{G}{G}",
  type_line: "Legendary Planeswalker — Garruk",
  oracle_text:
    "+1: Untap two target lands.\n−1: Create a 3/3 green Beast creature token.\n−4: Creatures you control get +3/+3 and gain trample until end of turn.",
};

describe("a double-faced card read back from a saved deck", () => {
  it.each([
    SHATTERSKULL_SMASHING,
    KAZUULS_FURY,
    TREASURE_MAP,
    VALKI_GOD_OF_LIES,
    BRIGHTCLIMB_PATHWAY,
  ])("keeps the text of both faces of $name", (card) => {
    expect(savedRow(card).cardFaces?.map((face) => face.oracleText)).toEqual(
      card.card_faces?.map((face) => face.oracle_text)
    );
  });

  it("still has a back whose land always enters tapped (Kazuul's Fury)", () => {
    expect(classifyCard(savedRow(KAZUULS_FURY))).toEqual(
      classifyCard(addedRow(KAZUULS_FURY))
    );
    expect(facesOf(savedRow(KAZUULS_FURY)).back?.oracleText).toContain(
      "enters tapped"
    );
  });

  it("is not a spell playable as a land when its front transforms into one (Treasure Map, CR 712.2)", () => {
    expect(classifyCard(savedRow(TREASURE_MAP))).toEqual(
      classifyCard(addedRow(TREASURE_MAP))
    );
    expect(classifyCard(savedRow(TREASURE_MAP)).kind).not.toBe("mdfc");
  });

  it("prints the same text on both sides once when the card is reversible", () => {
    const sameOnBothSides = {
      ...COMMAND_TOWER_REVERSIBLE,
      name: "Garruk Wildspeaker // Garruk Wildspeaker",
      card_faces: [GARRUK, GARRUK],
    };
    const row = savedRow(sameOnBothSides);

    expect(row.oracleText).toBe(GARRUK.oracle_text);
    expect(row.cardFaces?.map((face) => face.oracleText)).toEqual([
      GARRUK.oracle_text,
      GARRUK.oracle_text,
    ]);
    expect(buildTokenLibrary([row])).toEqual([
      expect.objectContaining({ name: "Beast", count: 1 }),
    ]);
  });
});

describe("a card printed on one side, read back from a saved deck", () => {
  it.each([
    ["adventurer", BONECRUSHER_GIANT],
    ["land with an adventure", MIDGAR],
    ["split", CUT_RIBBONS],
    ["flip", BUDOKA_GARDENER],
    ["preparation", ADVENTUROUS_EATER],
  ])("has no back to turn over: %s card", (_kind, card) => {
    expect(addedRow(card).cardFaces).toBeUndefined();
    expect(savedRow(card).cardFaces).toBeUndefined();
  });

  it("keeps both parts' texts apart for the rules that read them", () => {
    const { front, back } = facesOf(savedRow(BONECRUSHER_GIANT));

    expect([front.oracleText, back?.oracleText]).toEqual(
      BONECRUSHER_GIANT.card_faces?.map((face) => face.oracle_text)
    );
  });

  it("has no back in a deck saved when such a row kept no text", () => {
    const row = savedRow(BUDOKA_GARDENER, { oracleText: "" });

    expect(row.cardFaces).toBeUndefined();
  });
});
