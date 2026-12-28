// @vitest-environment node
/**
 * What others read of a build its owner shows (I-55 9.4): the resolved list and what it changes,
 * and never that a change waits for the owner.
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { buildCardOf, changesBetween } from "./build-rows";
import { cardsOfView, buildView } from "./build-view";
import {
  onShownBuild,
  publicCardsOf,
  sharedCardsOf,
  shownBuildOf,
} from "./shown-build";

const ATRAXA = newDeckCard("Atraxa, Praetors' Voice", {
  isCommander: true,
  category: "commander",
});
const KINNAN = newDeckCard("Kinnan, Bonder Prodigy", {
  isCommander: true,
  category: "commander",
});
const FOREST = newDeckCard("Forest", { quantity: 6 });
const ISLAND = newDeckCard("Island", { quantity: 4 });
const STUDY = newDeckCard("Rhystic Study");
const REMORA = newDeckCard("Mystic Remora");
const SOL_RING = newDeckCard("Sol Ring");
const OTHER_RING = newDeckCard("Sol Ring", { scryfallId: "ring-2" });

const MAIN = [ATRAXA, FOREST, ISLAND, STUDY, SOL_RING];

/** The build that wants these cards, made against {@link MAIN}, once main holds `now`. */
function shown(
  wanted: readonly NewDeckCard[],
  now: readonly NewDeckCard[] = MAIN,
  details: { targetBracket?: number | null } = {}
) {
  const cards = {
    main: now.map(buildCardOf),
    changes: changesBetween(MAIN.map(buildCardOf), wanted.map(buildCardOf)),
  };
  const read = shownBuildOf({
    id: "build-1",
    slug: "table-b2",
    name: "Table B2",
    description: "For the shop",
    targetBracket: 2,
    ...details,
    ...cards,
  });
  return { read, owned: buildView(cards) };
}

const listOf = (cards: readonly { name: string; quantity: number }[]) =>
  cards.map(({ name, quantity }) => `${quantity} ${name}`).toSorted();

describe("a build its owner shows", () => {
  it("is its name, its description, its resolved list and each thing it changes", () => {
    const { read } = shown([
      KINNAN,
      { ...FOREST, quantity: 8 },
      ISLAND,
      REMORA,
      OTHER_RING,
    ]);

    expect(read.head).toEqual({
      slug: "table-b2",
      name: "Table B2",
      description: "For the shop",
      changes: [
        {
          kind: "slot",
          slot: "commander",
          name: KINNAN.name,
          mainName: ATRAXA.name,
        },
        { kind: "add", name: "Mystic Remora", zone: "main", quantity: 1 },
        {
          kind: "quantity",
          name: "Forest",
          zone: "main",
          quantity: 8,
          mainQuantity: 6,
        },
        { kind: "printing", name: "Sol Ring", zone: "main" },
        { kind: "out", name: "Rhystic Study", zone: "main", quantity: 1 },
      ],
    });
    expect(listOf(read.cards)).toEqual([
      "1 Kinnan, Bonder Prodigy",
      "1 Mystic Remora",
      "1 Sol Ring",
      "4 Island",
      "8 Forest",
    ]);
    expect(read.cards.find(({ name }) => name === "Sol Ring")?.scryfallId).toBe(
      "ring-2"
    );
  });

  it("shows a slot it empties, and one it fills", () => {
    const { read } = shown([FOREST, ISLAND, STUDY, SOL_RING]);

    expect(read.head.changes).toEqual([
      { kind: "slot", slot: "commander", name: null, mainName: ATRAXA.name },
    ]);
    expect(read.cards.some(({ isCommander }) => isCommander)).toBe(false);
  });

  describe("with a change that waits for its owner", () => {
    // Main moved to 9 Forests and another commander since the build asked for 8 and Kinnan.
    const now = [
      { ...ATRAXA, name: "Breya, Etherium Shaper", scryfallId: "breya" },
      { ...FOREST, quantity: 9 },
      ISLAND,
      STUDY,
      SOL_RING,
    ];
    const held = shown(
      [KINNAN, { ...FOREST, quantity: 8 }, ISLAND, REMORA, SOL_RING],
      now
    );

    it("is the list its owner sees resolved", () => {
      expect(held.owned.held).toHaveLength(2);
      expect(held.read.cards).toEqual(cardsOfView(held.owned));
      expect(listOf(held.read.cards)).toContain("9 Forest");
    });

    it("says nothing of it, neither the change nor what it asked for", () => {
      expect(held.read.head.changes).toEqual([
        { kind: "add", name: "Mystic Remora", zone: "main", quantity: 1 },
        { kind: "out", name: "Rhystic Study", zone: "main", quantity: 1 },
      ]);
      const sent = JSON.stringify(held.read);
      expect(sent).not.toMatch(/held|review|absorbed|Kinnan/i);
    });
  });

  it("does not tell that main made one of its changes too", () => {
    const wanted = [
      ATRAXA,
      { ...FOREST, quantity: 8 },
      ISLAND,
      STUDY,
      SOL_RING,
    ];

    const { read, owned } = shown(wanted, wanted);

    expect(owned.absorbed).toHaveLength(1);
    expect(read.head.changes).toEqual([]);
  });
});

describe("a deck read on one of its builds", () => {
  const { read } = shown([ATRAXA, FOREST, ISLAND, REMORA, SOL_RING]);
  const deck = {
    name: "Atraxa counters",
    format: "commander",
    targetBracket: 4,
    cards: [],
  };

  it("has the build's cards and its bracket, and stays the deck", () => {
    const onBuild = onShownBuild(deck, read, publicCardsOf);

    expect(onBuild).toMatchObject({
      name: "Atraxa counters",
      targetBracket: 2,
      shownBuild: read.head,
    });
    expect(listOf(onBuild.cards)).toEqual(listOf(read.cards));
  });

  it("keeps the deck's bracket for a build without one", () => {
    const { read: bare } = shown(MAIN, MAIN, { targetBracket: null });

    expect(onShownBuild(deck, bare, publicCardsOf).targetBracket).toBe(4);
  });

  it("marks a card as today's rules do, whatever the change stored", () => {
    const { read: old } = shown([
      ...MAIN.slice(0, 3),
      newDeckCard("Rhystic Study", { scryfallId: "old", isGameChanger: false }),
      SOL_RING,
    ]);

    const { cards } = onShownBuild(deck, old, publicCardsOf);

    expect(
      cards.find(({ name }) => name === "Rhystic Study")?.isGameChanger
    ).toBe(true);
  });

  it("sends the public page and the share link the columns they show, and no other", () => {
    expect(Object.keys(publicCardsOf(read.cards)[0]).toSorted()).toEqual([
      "artCropUri",
      "category",
      "cmc",
      "colorIdentity",
      "id",
      "imageUri",
      "isCommander",
      "isGameChanger",
      "isPartner",
      "manaCost",
      "name",
      "price",
      "quantity",
      "scryfallId",
      "zone",
    ]);
    expect(Object.keys(sharedCardsOf(read.cards)[0]).toSorted()).toEqual([
      "artCropUri",
      "category",
      "cmc",
      "colorIdentity",
      "id",
      "imageUri",
      "isCommander",
      "isGameChanger",
      "isPartner",
      "manaCost",
      "name",
      "quantity",
      "typeLine",
      "zone",
    ]);
  });

  it("gives each row an id of its own that keeps their order as text", () => {
    const many = Array.from({ length: 12 }, () => read.cards[0]);

    const ids = publicCardsOf(many).map(({ id }) => id);

    expect(new Set(ids).size).toBe(12);
    expect(ids.toSorted()).toEqual(ids);
  });
});
