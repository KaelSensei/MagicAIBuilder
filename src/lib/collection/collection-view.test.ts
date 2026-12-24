/**
 * How the collection page orders, narrows and pages the player's rows: the
 * pure rules, on hand-made rows. The page's own behaviour is in
 * `CollectionPageClient.sort-and-filter.test.tsx`.
 */
import { describe, expect, it } from "vitest";
import { aCollectionCard } from "@/test/builders/collection";
import {
  arrangeCollection,
  arrangedRows,
  collectionPage,
  collectionRowValue,
  COLLECTION_PAGE_SIZE,
  COLLECTION_SORTS,
  DEFAULT_COLLECTION_SORT,
  formatCollectionSort,
  knowsEveryRow,
  parseCollectionFilter,
  parseCollectionSort,
  rowsByName,
  type CollectionView,
} from "./collection-view";
import type { CollectionCard } from "./types";

/** A row whose id is its name, so an order reads as a list of names. */
function owned(
  name: string,
  overrides: Partial<CollectionCard> = {}
): CollectionCard {
  return aCollectionCard({ id: name, scryfallId: name, name, ...overrides });
}

const EVERYTHING: CollectionView = {
  query: "",
  filter: "all",
  set: null,
  sort: DEFAULT_COLLECTION_SORT,
};

/** The ids shown, in order, for the default view with `overrides`. */
function shown(
  rows: readonly CollectionCard[],
  overrides: Partial<CollectionView> = {}
): readonly string[] {
  const arrangement = arrangeCollection(rows, { ...EVERYTHING, ...overrides });
  return arrangedRows(arrangement, rows).map((row) => row.id);
}

// Ten Opts are worth 5, one Ring 3 and one Vault 4; nobody knows a Token's price.
const OPT = owned("Opt", { quantity: 10, price: 0.5 });
const RING = owned("Ring", { quantity: 1, price: 3 });
const VAULT = owned("Vault", { quantity: 1, price: 4 });
const TOKEN = owned("Token", { quantity: 3, price: null });
const ROWS = [TOKEN, RING, VAULT, OPT];

describe("one set of the collection", () => {
  const set = {
    code: "mh2",
    name: "Modern Horizons 2",
    printings: new Set(["Ring", "Token", "sold"]),
  };

  it("shows the cards whose printing is of that set", () => {
    expect(shown(ROWS, { set })).toEqual(["Ring", "Token"]);
  });

  it("combines with the words and the filter", () => {
    expect(shown(ROWS, { set, query: "ring" })).toEqual(["Ring"]);
    expect(shown(ROWS, { set, filter: "unpriced" })).toEqual(["Token"]);
  });
});

describe("the order of the collection", () => {
  it("is by name at first", () => {
    expect(shown(ROWS)).toEqual(["Opt", "Ring", "Token", "Vault"]);
  });

  it.each([
    ["name:desc", ["Vault", "Token", "Ring", "Opt"]],
    ["value:desc", ["Opt", "Vault", "Ring", "Token"]],
    ["value:asc", ["Ring", "Vault", "Opt", "Token"]],
    ["price:desc", ["Vault", "Ring", "Opt", "Token"]],
    ["price:asc", ["Opt", "Ring", "Vault", "Token"]],
    ["quantity:desc", ["Opt", "Token", "Ring", "Vault"]],
    ["quantity:asc", ["Ring", "Vault", "Token", "Opt"]],
  ])("%s: unknown figures come last whichever way it runs", (word, order) => {
    const sort = parseCollectionSort(word);
    if (sort === null) throw new Error(`${word} is not offered`);
    expect(shown(ROWS, { sort })).toEqual(order);
  });

  it("counts a price of zero as a price, not as an unknown one", () => {
    const free = owned("Zero", { price: 0 });
    expect(
      shown([TOKEN, free], { sort: { key: "price", dir: "asc" } })
    ).toEqual(["Zero", "Token"]);
  });

  it("lists equal rows by name whichever way it runs, plain before foil", () => {
    const foil = owned("Ring foil", { name: "Ring", foil: true, price: 3 });
    const rows = [foil, RING, owned("Abbey", { price: 3 })];
    const order = ["Abbey", "Ring", "Ring foil"];
    expect(shown(rows, { sort: { key: "price", dir: "desc" } })).toEqual(order);
    expect(shown(rows, { sort: { key: "price", dir: "asc" } })).toEqual(order);
    expect(rowsByName(rows).map((row) => row.id)).toEqual(order);
  });

  it("leaves the rows it was given in their own order", () => {
    const rows = [VAULT, OPT];
    arrangeCollection(rows, EVERYTHING);
    expect(rows).toEqual([VAULT, OPT]);
  });
});

describe("what the collection shows", () => {
  const FOIL = owned("Foil Ring", { foil: true, price: 9 });

  it.each([
    ["all", ["Foil Ring", "Ring", "Token"]],
    ["foil", ["Foil Ring"]],
    ["nonfoil", ["Ring", "Token"]],
    ["unpriced", ["Token"]],
  ] as const)("filter %s", (filter, ids) => {
    expect(shown([RING, TOKEN, FOIL], { filter })).toEqual(ids);
  });

  it("keeps the rows whose name holds the words typed, in any case and without the spaces around", () => {
    expect(shown([RING, TOKEN, FOIL], { query: "  rING " })).toEqual([
      "Foil Ring",
      "Ring",
    ]);
  });

  it("applies the words and the filter together", () => {
    expect(
      shown([RING, TOKEN, FOIL], { query: "ring", filter: "foil" })
    ).toEqual(["Foil Ring"]);
  });
});

describe("an arrangement after the collection changed", () => {
  const byValue: CollectionView = {
    ...EVERYTHING,
    sort: { key: "value", dir: "desc" },
  };
  const arrangement = arrangeCollection(ROWS, byValue);

  it("keeps an edited row in its place, with its new figures", () => {
    const moreRings = { ...RING, quantity: 50 };
    const rows = [TOKEN, moreRings, VAULT, OPT];
    expect(knowsEveryRow(arrangement, rows)).toBe(true);
    expect(arrangedRows(arrangement, rows)).toEqual([
      OPT,
      VAULT,
      moreRings,
      TOKEN,
    ]);
  });

  it("leaves out a removed row", () => {
    expect(arrangedRows(arrangement, [TOKEN, RING, OPT])).toEqual([
      OPT,
      RING,
      TOKEN,
    ]);
  });

  it("does not know a row added since", () => {
    expect(knowsEveryRow(arrangement, [...ROWS, owned("New")])).toBe(false);
  });

  it("knows the rows its filter leaves out", () => {
    const foils = arrangeCollection(ROWS, { ...EVERYTHING, filter: "foil" });
    expect(knowsEveryRow(foils, ROWS)).toBe(true);
    expect(arrangedRows(foils, ROWS)).toEqual([]);
  });
});

describe("the value of a row", () => {
  it("is what its copies are worth together, or unknown", () => {
    expect(collectionRowValue(OPT)).toBe(5);
    expect(collectionRowValue(TOKEN)).toBeNull();
  });
});

describe("the pages of the collection", () => {
  const rows = Array.from(
    { length: 2 * COLLECTION_PAGE_SIZE + 1 },
    (_, index) => owned(`Card ${index}`)
  );

  it("cuts the rows into pages and says which rows each holds", () => {
    const second = collectionPage(rows, 2);
    expect(second).toMatchObject({
      number: 2,
      count: 3,
      first: COLLECTION_PAGE_SIZE + 1,
      last: 2 * COLLECTION_PAGE_SIZE,
      total: rows.length,
    });
    expect(second.rows).toEqual(
      rows.slice(COLLECTION_PAGE_SIZE, 2 * COLLECTION_PAGE_SIZE)
    );
    expect(collectionPage(rows, 3).rows).toEqual(rows.slice(-1));
  });

  it("answers the nearest page when there is no such page", () => {
    expect(collectionPage(rows, 9)).toMatchObject({
      number: 3,
      last: rows.length,
    });
    expect(collectionPage(rows, 0).number).toBe(1);
  });

  it("holds a full page on one page, and no rows on one empty page", () => {
    expect(collectionPage(rows.slice(0, COLLECTION_PAGE_SIZE), 1).count).toBe(
      1
    );
    expect(collectionPage([], 1)).toEqual({
      number: 1,
      count: 1,
      first: 0,
      last: 0,
      total: 0,
      rows: [],
    });
  });
});

describe("the words of an order and of a filter", () => {
  it("reads back every order it writes", () => {
    for (const sort of COLLECTION_SORTS) {
      expect(parseCollectionSort(formatCollectionSort(sort))).toEqual(sort);
    }
  });

  it("refuses words it does not offer", () => {
    expect(parseCollectionSort("name")).toBeNull();
    expect(parseCollectionSort("set:asc")).toBeNull();
    expect(parseCollectionFilter("signed")).toBeNull();
    expect(parseCollectionFilter("foil")).toBe("foil");
  });
});
