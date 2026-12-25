/**
 * What a saved deck holds (I-19 requirement 1.2): what a player reads at the
 * table, and none of what only the builder or its owner needs.
 */
import { describe, expect, it } from "vitest";
import type { ApiDeck, ApiDeckCard } from "@/lib/db/deck-api";
import { emptyApiDeck } from "@/test/in-memory-deck-api";
import {
  offlineDeckOf,
  pictureUrlsOf,
  withLocalPictures,
  type OfflineDeck,
} from "./offline-deck";

const SOL_RING_ID = "fc817e07-c1f3-469f-9cf7-0945dea7400f";
const LILIANA_ID = "a3b7a8ff-1d5c-4d3c-9b7f-0d2bfbd1c001";

const pictureOf = (id: string, side = "front") =>
  `https://cards.scryfall.io/grid/${side}/${id[0]}/${id[1]}/${id}.webp`;

/** A stored row: a main-deck artifact without a picture unless told otherwise. */
function aRow(name: string, overrides: Partial<ApiDeckCard> = {}): ApiDeckCard {
  return {
    id: `row-${name}`,
    deckId: "deck-1",
    scryfallId: SOL_RING_ID,
    name,
    manaCost: "",
    cmc: 0,
    typeLine: "Artifact",
    oracleText: "",
    colorIdentity: [],
    isGameChanger: false,
    isBanned: false,
    price: 12.5,
    imageUri: "",
    artCropUri: "https://cards.scryfall.io/art/front/a/b/ab.webp",
    category: "artifact",
    quantity: 1,
    notes: "owner's private note",
    zone: "main",
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

const KRENKO = aRow("Krenko, Mob Boss", {
  category: "commander",
  isCommander: true,
  manaCost: "{2}{R}{R}",
  typeLine: "Legendary Creature — Goblin Warrior",
  oracleText: "{T}: Create two 1/1 red Goblin creature tokens.",
  power: "3",
  toughness: "3",
  imageUri: `https://cards.scryfall.io/normal/front/c/d/cd9fec9d-23c8-4d35-97c1-9499527198fb.jpg?1600000000`,
});
const LILIANA = aRow(
  "Liliana, Heretical Healer // Liliana, Defiant Necromancer",
  {
    scryfallId: LILIANA_ID,
    category: "planeswalker",
    manaCost: "{1}{B}{B}",
    typeLine:
      "Legendary Creature — Human Cleric // Legendary Planeswalker — Liliana",
    oracleText: 'Lifelink // −8: You get an emblem with "…"',
    power: "2",
    toughness: "3",
    imageUri: pictureOf(LILIANA_ID),
  }
);

const deckWith = (
  cards: readonly ApiDeckCard[],
  overrides: Partial<ApiDeck> = {}
): OfflineDeck =>
  offlineDeckOf({
    ...emptyApiDeck("deck-1", "Goblins"),
    cards: [...cards],
    ...overrides,
  });

const cardNamed = (deck: OfflineDeck, name: string) =>
  deck.cards.find((card) => card.name === name);

describe("offlineDeckOf", () => {
  it("holds the commander, the main deck by category and its count", () => {
    const deck = deckWith([
      KRENKO,
      aRow("Sol Ring"),
      aRow("Mountain", { category: "land", quantity: 30 }),
    ]);

    expect(deck).toMatchObject({ id: "deck-1", name: "Goblins" });
    expect(deck.table.cardCount).toBe(32);
    expect(deck.table.commandZone.map(({ card }) => card.name)).toEqual([
      "Krenko, Mob Boss",
    ]);
    expect(deck.table.groups.map(({ id, count }) => [id, count])).toEqual([
      ["artifact", 1],
      ["land", 30],
    ]);
  });

  it("holds each card's cost, type, text and size, to read without its picture", () => {
    expect(cardNamed(deckWith([KRENKO]), "Krenko, Mob Boss")).toEqual({
      id: KRENKO.id,
      name: "Krenko, Mob Boss",
      size: "3/3",
      faces: [
        {
          name: "Krenko, Mob Boss",
          manaCost: "{2}{R}{R}",
          typeLine: "Legendary Creature — Goblin Warrior",
          oracleText: "{T}: Create two 1/1 red Goblin creature tokens.",
          picture:
            "https://cards.scryfall.io/grid/front/c/d/cd9fec9d-23c8-4d35-97c1-9499527198fb.webp?1600000000",
        },
      ],
    });
    expect(
      cardNamed(deckWith([aRow("Sol Ring")]), "Sol Ring")?.size
    ).toBeNull();
  });

  it("keeps both faces of a double-faced card, each with its picture", () => {
    const faces = cardNamed(deckWith([LILIANA]), LILIANA.name)?.faces;

    expect(faces?.map(({ name, picture }) => [name, picture])).toEqual([
      ["Liliana, Heretical Healer", pictureOf(LILIANA_ID)],
      ["Liliana, Defiant Necromancer", pictureOf(LILIANA_ID, "back")],
    ]);
  });

  it("lists the sideboard apart and leaves the maybeboard out", () => {
    const deck = deckWith([
      aRow("Sol Ring"),
      aRow("Pyroblast", { zone: "sideboard", quantity: 2 }),
      aRow("Abrade", { zone: "sideboard" }),
      aRow("Maybe Later", { zone: "maybeboard" }),
    ]);

    expect(
      deck.sideboard.map(({ name, quantity }) => [name, quantity])
    ).toEqual([
      ["Abrade", 1],
      ["Pyroblast", 2],
    ]);
    expect(deck.cards.map(({ name }) => name)).not.toContain("Maybe Later");
  });

  it("holds the tokens, the emblems and the other game pieces the deck needs", () => {
    const deck = deckWith([
      KRENKO,
      LILIANA,
      aRow("Palace Jailer", { oracleText: "You become the monarch." }),
      aRow("Not Played", {
        zone: "maybeboard",
        oracleText: "Create a 5/5 red Dragon creature token.",
      }),
    ]);

    expect(deck.tokens.map(({ name, count }) => [name, count])).toEqual([
      ["Goblin", 2],
      ["Liliana, Defiant Necromancer Emblem", 1],
    ]);
    expect(deck.pieces).toEqual([
      { kind: "monarch", cardNames: ["Palace Jailer"] },
    ]);
  });

  it("holds the primer as written, and an empty one as empty", () => {
    expect(deckWith([], { description: "# Plan" }).primer).toBe("# Plan");
    expect(deckWith([], { description: "  \n" }).primer).toBe("");
  });

  it("holds none of the owner's private data", () => {
    const saved = JSON.stringify(
      deckWith([KRENKO, LILIANA], {
        budget: 250,
        tags: ["secret-tag"],
        shareToken: "share-token",
        folderId: "folder-1",
      })
    );

    for (const secret of [
      "private note",
      "12.5",
      "250",
      "secret-tag",
      "share-token",
      "folder-1",
    ]) {
      expect(saved).not.toContain(secret);
    }
  });
});

describe("the pictures of a saved deck", () => {
  const deck = deckWith([
    KRENKO,
    LILIANA,
    aRow("Sol Ring", { imageUri: pictureOf(SOL_RING_ID) }),
    aRow("Sol Ring", { id: "again", imageUri: pictureOf(SOL_RING_ID) }),
    aRow("Abrade", { zone: "sideboard", imageUri: pictureOf("ab") }),
    aRow("No Picture"),
  ]);

  it("are each asked for once, both faces and the sideboard included", () => {
    expect([...pictureUrlsOf(deck)].sort()).toEqual(
      [
        "https://cards.scryfall.io/grid/front/c/d/cd9fec9d-23c8-4d35-97c1-9499527198fb.webp?1600000000",
        pictureOf(LILIANA_ID),
        pictureOf(LILIANA_ID, "back"),
        pictureOf(SOL_RING_ID),
        pictureOf("ab"),
      ].sort()
    );
  });

  it("are read from the device, and one that was not saved is left out", () => {
    const local = withLocalPictures(
      deck,
      new Map([
        [pictureOf(LILIANA_ID, "back"), "blob:back"],
        [pictureOf(SOL_RING_ID), "blob:ring"],
        [pictureOf("ab"), "blob:abrade"],
      ])
    );

    expect(
      cardNamed(local, LILIANA.name)?.faces.map(({ picture }) => picture)
    ).toEqual(["", "blob:back"]);
    expect(local.table.commandZone[0]?.card.imageUri).toBe("");
    expect(
      local.table.groups
        .find(({ id }) => id === "artifact")
        ?.cards.filter(({ name }) => name === "Sol Ring")
        .map(({ imageUri }) => imageUri)
    ).toEqual(["blob:ring", "blob:ring"]);
    expect(local.sideboard[0]?.imageUri).toBe("blob:abrade");
    expect(JSON.stringify(local)).not.toContain("https://cards.scryfall.io");
  });
});

describe("what a card shows at the table", () => {
  it("keeps the picture of the printing its owner chose, on the front only", () => {
    const chosen = pictureOf(SOL_RING_ID);
    const [liliana] = deckWith([{ ...LILIANA, imageUri: chosen }]).cards;

    expect(liliana?.faces.map(({ picture }) => picture)).toEqual([
      chosen,
      pictureOf(LILIANA_ID, "back"),
    ]);
  });

  it("gives no size to a card that lacks half of one", () => {
    const { cards } = deckWith([
      aRow("Vehicle", { power: "3" }),
      aRow("Wall", { toughness: "4" }),
    ]);

    expect(cards.map(({ size }) => size)).toEqual([null, null]);
  });

  it("lists a commander stored in the sideboard once, as the commander", () => {
    const deck = deckWith([{ ...KRENKO, zone: "sideboard" }]);

    expect(deck.sideboard).toEqual([]);
  });
});
