/**
 * The deck a playtest of a saved version deals (I-07, US-07-14-02): the open
 * deck's settings with the version's cards in place of its own.
 */
import { describe, expect, it } from "vitest";
import { aDeck } from "@/test/builders/deck";
import { aDeckCard } from "@/test/builders/card";
import { addedRow, SHATTERSKULL_SMASHING } from "./fixtures/land-shape-cards";
import { savedVersionDeck } from "./saved-version-deck";
import type { PlayableSnapshotCard } from "./snapshot-played-cards";

/** @returns one card of a saved version, as the snapshot route answers it */
function savedCard(
  name: string,
  overrides: Partial<PlayableSnapshotCard> = {}
): PlayableSnapshotCard {
  return {
    name,
    quantity: 1,
    colorIdentity: [],
    scryfallId: `scryfall-${name}`,
    manaCost: "",
    cmc: 0,
    typeLine: "",
    oracleText: "",
    imageUri: "",
    category: "other",
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

const THRASIOS = savedCard("Thrasios, Triton Hero", { isCommander: true });
const TYMNA = savedCard("Tymna the Weaver", {
  isCommander: true,
  isPartner: true,
});

/** The deck as it is now: another commander, a companion, and cards in each zone. */
const DECK_NOW = aDeck({
  id: "deck-1",
  name: "Partners",
  format: "commander",
  targetBracket: 4,
  commander: aDeckCard({ id: "kenrith", name: "Kenrith" }),
  companion: aDeckCard({ id: "lurrus", name: "Lurrus" }),
  cards: [
    aDeckCard({ id: "study", name: "Rhystic Study" }),
    aDeckCard({ id: "maybe", name: "Mana Drain", zone: "maybeboard" }),
  ],
  maybeboard: [
    aDeckCard({ id: "maybe", name: "Mana Drain", zone: "maybeboard" }),
  ],
  cardRowCount: 4,
});

describe("savedVersionDeck", () => {
  it("holds the version's commanders and main deck, and none of the deck's own cards", () => {
    const played = savedVersionDeck(DECK_NOW, [
      THRASIOS,
      TYMNA,
      savedCard("Forest", { quantity: 10 }),
      savedCard("Sol Ring"),
    ]);

    expect(played.commander?.name).toBe("Thrasios, Triton Hero");
    expect(played.partner?.name).toBe("Tymna the Weaver");
    expect(played.companion).toBeNull();
    expect(played.maybeboard).toEqual([]);
    expect(
      played.cards.map(({ name, quantity, zone }) => ({ name, quantity, zone }))
    ).toEqual([
      { name: "Forest", quantity: 10, zone: "main" },
      { name: "Sol Ring", quantity: 1, zone: "main" },
    ]);
    expect(played.cardRowCount).toBe(4);
  });

  it("has no commander when the version had none", () => {
    const played = savedVersionDeck(DECK_NOW, [savedCard("Sol Ring")]);

    expect(played.commander).toBeNull();
    expect(played.partner).toBeNull();
  });

  it("keeps the deck's id, name, format and target bracket, which a version does not store", () => {
    expect(savedVersionDeck(DECK_NOW, [])).toMatchObject({
      id: "deck-1",
      name: "Partners",
      format: "commander",
      targetBracket: 4,
    });
  });

  // The zones find, tap and key a card by its id.
  it("gives every row its own id, even two rows of the same printing", () => {
    const { commander, cards } = savedVersionDeck(DECK_NOW, [
      THRASIOS,
      savedCard("Sol Ring"),
      savedCard("Sol Ring"),
    ]);

    const ids = [commander, ...cards].map((card) => card?.id);
    expect(new Set(ids).size).toBe(3);
  });

  it("carries what a game shows of a card: its cost, mana value, type, text, colours, image and category", () => {
    const [solRing] = savedVersionDeck(DECK_NOW, [
      savedCard("Sol Ring", {
        manaCost: "{1}",
        cmc: 1,
        typeLine: "Artifact",
        oracleText: "{T}: Add {C}{C}.",
        colorIdentity: ["G"],
        imageUri: "https://cards.scryfall.io/normal/sol-ring.jpg",
        category: "ramp",
      }),
    ]).cards;

    expect(solRing).toMatchObject({
      scryfallId: "scryfall-Sol Ring",
      manaCost: "{1}",
      cmc: 1,
      typeLine: "Artifact",
      oracleText: "{T}: Add {C}{C}.",
      colorIdentity: ["G"],
      imageUri: "https://cards.scryfall.io/normal/sol-ring.jpg",
      category: "ramp",
    });
  });

  it("makes nothing up for the columns the snapshot route keeps back", () => {
    const [solRing] = savedVersionDeck(DECK_NOW, [savedCard("Sol Ring")]).cards;

    expect(solRing).toMatchObject({
      notes: null,
      price: null,
      isBanned: false,
      isGameChanger: false,
      artCropUri: "",
    });
  });

  // CR 712.9: a modal double-faced card may be played as its land face, so
  // the opening-hand advice counts it as a land.
  it("rebuilds the faces of a modal card, so its land face still counts as a land", () => {
    const { name, manaCost, typeLine, oracleText } = addedRow(
      SHATTERSKULL_SMASHING
    );
    const [smashing] = savedVersionDeck(DECK_NOW, [
      savedCard(name, { manaCost, typeLine, oracleText }),
    ]).cards;

    expect(smashing.cardFaces?.map((face) => face.name)).toEqual([
      "Shatterskull Smashing",
      "Shatterskull, the Hammer Pass",
    ]);
    expect(smashing.isFlexibleLand).toBe(true);
  });

  it("leaves the open deck as it was", () => {
    const before = structuredClone(DECK_NOW);
    savedVersionDeck(DECK_NOW, [THRASIOS, savedCard("Sol Ring")]);
    expect(DECK_NOW).toEqual(before);
  });
});
