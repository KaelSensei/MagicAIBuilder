/**
 * The deck a webcam player reads at the table (I-50 requirement 6.1): what
 * goes on top, how the main deck is grouped and counted, and what a search
 * keeps.
 *
 * Solitary: a pure policy, tested on stored rows.
 */
import { describe, expect, it } from "vitest";
import { tableDeckOf, type TableDeckRow } from "./table-deck";
import {
  cardsInReadingOrder,
  placeInReadingOrder,
  searchTableGroups,
  type TableGroup,
} from "./table-deck-groups";

/** One stored row: a main-deck artifact with one copy unless told otherwise. */
function aRow(
  name: string,
  overrides: Partial<TableDeckRow> = {}
): TableDeckRow {
  return {
    id: `row-${name}`,
    name,
    category: "artifact",
    quantity: 1,
    imageUri: "",
    zone: "main",
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

const THRASIOS = aRow("Thrasios, Triton Hero", {
  category: "commander",
  isCommander: true,
});
const TYMNA = aRow("Tymna the Weaver", {
  category: "commander",
  isCommander: true,
  isPartner: true,
});
const LURRUS = aRow("Lurrus of the Dream-Den", { category: "companion" });

/** The groups as `id count: names`, short enough to read in a failure. */
function outline(groups: readonly TableGroup[]): readonly string[] {
  return groups.map(
    ({ id, count, cards }) =>
      `${id} ${count}: ${cards.map((card) => card.name).join(", ")}`
  );
}

describe("tableDeckOf", () => {
  it("puts the commander, its partner and the companion on top, whatever the stored order", () => {
    const deck = tableDeckOf({
      name: "Partners",
      cards: [LURRUS, aRow("Sol Ring"), TYMNA, THRASIOS],
    });

    expect(deck.commandZone.map(({ slot, card }) => [slot, card.name])).toEqual(
      [
        ["commander", "Thrasios, Triton Hero"],
        ["partner", "Tymna the Weaver"],
        ["companion", "Lurrus of the Dream-Den"],
      ]
    );
    expect(outline(deck.groups)).toEqual(["artifact 1: Sol Ring"]);
  });

  it("groups the main deck in the app's order, counts the copies and lists the names alphabetically", () => {
    const deck = tableDeckOf({
      name: "Blue",
      cards: [
        aRow("Snow-Covered Island", { category: "land", quantity: 3 }),
        aRow("Sol Ring"),
        aRow("Island", { category: "land", quantity: 30 }),
        aRow("Arcane Signet"),
        aRow("Snapcaster Mage", { category: "creature" }),
      ],
    });

    expect(outline(deck.groups)).toEqual([
      "creature 1: Snapcaster Mage",
      "artifact 2: Arcane Signet, Sol Ring",
      "land 33: Island, Snow-Covered Island",
    ]);
  });

  it("leaves the sideboard and the maybeboard out of the list and the count", () => {
    const deck = tableDeckOf({
      name: "Boards",
      cards: [
        THRASIOS,
        aRow("Island", { category: "land", quantity: 99 }),
        aRow("Negate", { zone: "sideboard", quantity: 3 }),
        aRow("Counterspell", { zone: "maybeboard" }),
      ],
    });

    expect(outline(deck.groups)).toEqual(["land 99: Island"]);
    expect(deck.cardCount).toBe(100);
  });

  it("keeps a card filed under a category the app does not know, with the other cards", () => {
    const deck = tableDeckOf({
      name: "Old rows",
      cards: [
        aRow("Mystery Card", { category: "from-a-later-build" }),
        aRow("Conspiracy", { category: "other" }),
      ],
    });

    expect(outline(deck.groups)).toEqual(["other 2: Conspiracy, Mystery Card"]);
  });

  it("copies only what the table shows, so an owner's note never reaches the page", () => {
    const stored = { ...aRow("Sol Ring"), notes: "cut this first" };

    const deck = tableDeckOf({ name: "Mine", cards: [stored] });

    expect(deck).toEqual({
      name: "Mine",
      cardCount: 1,
      commandZone: [],
      groups: [
        {
          id: "artifact",
          count: 1,
          cards: [
            { id: "row-Sol Ring", name: "Sol Ring", quantity: 1, imageUri: "" },
          ],
        },
      ],
    });
  });
});

describe("searchTableGroups", () => {
  const { groups } = tableDeckOf({
    name: "Search",
    cards: [
      aRow("Lim-Dûl's Vault", { category: "instant" }),
      aRow("Æther Vial", { quantity: 2 }),
      aRow("Sol Ring"),
      aRow("Island", { category: "land", quantity: 30 }),
    ],
  });

  it.each(["", "   "])("keeps every group for the blank query %j", (query) => {
    expect(searchTableGroups(groups, query)).toEqual(groups);
  });

  it("keeps the matching cards, counts them again and drops the empty groups", () => {
    expect(outline(searchTableGroups(groups, "vial"))).toEqual([
      "artifact 2: Æther Vial",
    ]);
  });

  it.each([
    ["another case", "SOL RING", "Sol Ring"],
    ["spaces around it", "  sol ring ", "Sol Ring"],
    ["no accent", "lim-dul", "Lim-Dûl's Vault"],
    ["an accent the name lacks", "íslánd", "Island"],
    ["the apostrophe a phone types", "dûl’s", "Lim-Dûl's Vault"],
    ["an opening quote for the apostrophe", "dûl‘s", "Lim-Dûl's Vault"],
    ["a ligature spelled out", "aether", "Æther Vial"],
    ["words in another order", "ring sol", "Sol Ring"],
  ])("finds a card typed with %s", (_, query, name) => {
    const found = searchTableGroups(groups, query);

    expect(
      found.flatMap(({ cards }) => cards).map((card) => card.name)
    ).toEqual([name]);
  });

  it("finds nothing when one of the words is missing from the name", () => {
    expect(searchTableGroups(groups, "sol vault")).toEqual([]);
  });
});

describe("cardsInReadingOrder", () => {
  it("reads the command zone first, then each group from top to bottom", () => {
    const { commandZone, groups } = tableDeckOf({
      name: "Reading",
      cards: [
        aRow("Island", { category: "land", quantity: 30 }),
        aRow("Sol Ring"),
        aRow("Arcane Signet"),
        LURRUS,
        TYMNA,
        THRASIOS,
      ],
    });

    expect(
      cardsInReadingOrder(commandZone, groups).map((card) => card.name)
    ).toEqual([
      "Thrasios, Triton Hero",
      "Tymna the Weaver",
      "Lurrus of the Dream-Den",
      "Arcane Signet",
      "Sol Ring",
      "Island",
    ]);
  });
});

describe("placeInReadingOrder", () => {
  const cards = [THRASIOS, aRow("Sol Ring"), aRow("Island")];

  it.each([
    ["Thrasios, Triton Hero", 1, undefined, "Sol Ring"],
    ["Sol Ring", 2, "Thrasios, Triton Hero", "Island"],
    ["Island", 3, "Sol Ring", undefined],
  ])(
    "gives %s its position and the cards on each side, none past an end",
    (name, current, previous, next) => {
      const place = placeInReadingOrder(cards, `row-${name}`);

      expect(place.current).toBe(current);
      expect(place.total).toBe(3);
      expect(place.previous?.name).toBe(previous);
      expect(place.next?.name).toBe(next);
    }
  );
});
