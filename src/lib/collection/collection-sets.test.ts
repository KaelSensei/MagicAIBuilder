/**
 * The sets a player owns cards of: counted, found by name or code, and turned
 * into a filter. The page's own behaviour is in
 * `CollectionPageClient.set-filter.test.tsx`.
 */
import { describe, expect, it } from "vitest";
import { aCollectionCard } from "@/test/builders/collection";
import {
  chooseSet,
  matchingSets,
  ownedSets,
  printingsToRead,
  withPrintingsOf,
  type PrintingSets,
} from "./collection-sets";

const HORIZONS = { code: "mh2", name: "Modern Horizons 2" };
const DOMINARIA = { code: "dom", name: "Dominaria" };
const DOMINARIA_UNITED = { code: "dmu", name: "Dominaria United" };

function copies(scryfallId: string, quantity: number, foil = false) {
  return aCollectionCard({
    id: `${scryfallId}-${foil}`,
    scryfallId,
    quantity,
    foil,
  });
}

const KNOWN: PrintingSets = new Map([
  ["ragavan", HORIZONS],
  ["counterspell", HORIZONS],
  ["opt", DOMINARIA],
  ["ghost", null],
]);

describe("the sets owned", () => {
  it("are listed by name with every copy counted, foils included", () => {
    const rows = [
      copies("ragavan", 1),
      copies("ragavan", 2, true),
      copies("counterspell", 4),
      copies("opt", 3),
    ];

    expect(ownedSets(rows, KNOWN)).toEqual({
      sets: [
        { ...DOMINARIA, copies: 3 },
        { ...HORIZONS, copies: 7 },
      ],
      unknownCopies: 0,
      unreadCopies: 0,
    });
  });

  it("tell copies without a known set from copies whose set was not read", () => {
    const rows = [
      copies("ghost", 2),
      copies("ghost", 1, true),
      copies("new", 5),
    ];

    expect(ownedSets(rows, KNOWN)).toEqual({
      sets: [],
      unknownCopies: 3,
      unreadCopies: 5,
    });
  });
});

describe("looking for a set", () => {
  const SETS = [DOMINARIA, DOMINARIA_UNITED, HORIZONS].map((set) => ({
    ...set,
    copies: 1,
  }));
  const found = (words: string) =>
    matchingSets(SETS, words).map((set) => set.code);

  it.each([
    ["part of a name, whatever the case", "HORIZONS", ["mh2"]],
    ["the start of a code", " Dm ", ["dmu"]],
    ["nothing typed", "  ", ["dom", "dmu", "mh2"]],
    ["words no set has", "ravnica", []],
  ])("finds by %s", (_, words, codes) => {
    expect(found(words)).toEqual(codes);
  });

  it("puts the set of an exact code first", () => {
    const sets = [
      { code: "abc", name: "A Dom of Sets", copies: 1 },
      { ...DOMINARIA, copies: 1 },
      { code: "xyz", name: "Zdom", copies: 1 },
    ];
    expect(matchingSets(sets, "DOM").map((set) => set.code)).toEqual([
      "dom",
      "abc",
      "xyz",
    ]);
  });
});

describe("the printings still to read", () => {
  it("are each named once, without those already read, found or not", () => {
    const rows = [
      copies("new", 1),
      copies("new", 1, true),
      copies("ghost", 1),
      copies("opt", 1),
      copies("other", 1),
    ];
    expect(printingsToRead(rows, KNOWN)).toEqual(["new", "other"]);
  });
});

describe("a chosen set", () => {
  it("holds the printings of its set alone", () => {
    expect(chooseSet(HORIZONS, KNOWN)).toEqual({
      ...HORIZONS,
      printings: new Set(["ragavan", "counterspell"]),
    });
  });

  it("takes in a printing read since", () => {
    const chosen = chooseSet(HORIZONS, KNOWN);
    const since = new Map([...KNOWN, ["murktide", HORIZONS] as const]);

    expect(withPrintingsOf(chosen, since).printings).toContain("murktide");
  });

  it("stays the same object when what was read is of other sets", () => {
    const chosen = chooseSet(HORIZONS, KNOWN);
    const since = new Map([...KNOWN, ["llanowar", DOMINARIA] as const]);

    expect(withPrintingsOf(chosen, since)).toBe(chosen);
  });
});
