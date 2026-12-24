/**
 * How the lines an edited decklist has for one card settle on the rows the deck holds of it, in one
 * zone: which row takes which printing, how many copies each keeps, and what has to be added.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import { settleLines, type HeldRow, type WantedCopies } from "./bulk-edit-rows";

const printing = (id: string) => aScryfallCard({ id, name: "Island" });

/** A row of `quantity` copies, in the printing of the same letter as its id. */
const held = (id: string, quantity: number): HeldRow => ({
  card: aDeckCard({ id, scryfallId: id.toUpperCase(), name: "Island" }),
  quantity,
  isFull: false,
});

/** The copy a leftover commander's slot holds. */
const seated = (id: string): HeldRow => ({ ...held(id, 1), isFull: true });

/** A line: its copies, and the printing it names, if any. */
const line = (quantity: number, printingId?: string): WantedCopies => ({
  quantity,
  printing: printingId === undefined ? null : printing(printingId),
});

/** Settles the lines, and writes each row as `id: copies printing`, each addition as `+copies printing`. */
function settled(
  rows: readonly HeldRow[],
  lines: readonly WantedCopies[]
): readonly string[] {
  const result = settleLines(rows, lines);
  return [
    ...result.rows.map(
      ({ row, quantity, printing: taken }) =>
        `${row.card.id}: ${quantity} ${taken?.id ?? row.card.scryfallId}`
    ),
    ...result.added.map(
      (copies) => `+${copies.quantity} ${copies.printing?.id ?? "any"}`
    ),
  ];
}

describe("lines that name no printing", () => {
  it.each([
    ["no line", [], ["a: 0 A", "b: 0 B"]],
    ["the same copies", [line(4), line(3)], ["a: 4 A", "b: 3 B"]],
    ["the same copies on one line", [line(7)], ["a: 4 A", "b: 3 B"]],
    ["more copies, on the first row", [line(9)], ["a: 6 A", "b: 3 B"]],
    ["fewer copies, off the last row", [line(5)], ["a: 4 A", "b: 1 B"]],
    ["copies the first row covers", [line(4)], ["a: 4 A", "b: 0 B"]],
    ["fewer copies than the first row", [line(2)], ["a: 2 A", "b: 0 B"]],
  ])("settle %s", (_case, lines, expected) => {
    expect(settled([held("a", 4), held("b", 3)], lines)).toEqual(expected);
  });

  it("leave rows that hold more than 99 copies together as they are", () => {
    expect(
      settled([held("a", 60), held("b", 60)], [line(60), line(60)])
    ).toEqual(["a: 60 A", "b: 60 B"]);
  });

  it("raise a row to 99 copies at most", () => {
    expect(settled([held("a", 60)], [line(60), line(60)])).toEqual(["a: 99 A"]);
  });

  it("are added together, 99 copies at most, when the deck has no row", () => {
    expect(settled([], [line(2), line(3)])).toEqual(["+5 any"]);
    expect(settled([], [line(60), line(60)])).toEqual(["+99 any"]);
  });
});

describe("a line that names a printing", () => {
  it.each([
    ["changes the only row to it", [held("a", 1)], [line(1, "X")], ["a: 1 X"]],
    [
      "changes the row's copies with it",
      [held("a", 1)],
      [line(3, "X")],
      ["a: 3 X"],
    ],
    [
      "leaves the row already in it",
      [held("a", 4)],
      [line(4, "A")],
      ["a: 4 A"],
    ],
    [
      "finds its row wherever it is written",
      [held("a", 4), held("b", 3)],
      [line(3, "B"), line(4, "A")],
      ["b: 3 B", "a: 4 A"],
    ],
    [
      "changes the row its rank gives it",
      [held("a", 5), held("b", 5)],
      [line(5), line(5, "X")],
      ["b: 5 X", "a: 5 A"],
    ],
    [
      "changes the first row when it is the first line",
      [held("a", 4), held("b", 3)],
      [line(4, "X"), line(3)],
      ["a: 4 X", "b: 3 B"],
    ],
    [
      "is added beside the copies another line keeps",
      [held("a", 10)],
      [line(10), line(2, "X")],
      ["a: 10 A", "+2 X"],
    ],
    [
      "is added beside the copies one line keeps for two rows",
      [held("a", 5), held("b", 5)],
      [line(10), line(2, "X")],
      ["a: 5 A", "b: 5 B", "+2 X"],
    ],
    [
      "takes no row from a line that names none, even written first",
      [held("a", 10)],
      [line(6, "X"), line(4)],
      ["a: 4 A", "+6 X"],
    ],
    [
      "takes the row a deleted line leaves",
      [held("a", 4), held("b", 3)],
      [line(4, "X")],
      ["a: 4 X", "b: 0 B"],
    ],
    [
      "is added when every row has its own line",
      [held("a", 4), held("b", 3)],
      [line(4, "A"), line(3, "B"), line(2, "X")],
      ["a: 4 A", "b: 3 B", "+2 X"],
    ],
    ["is added when the deck has no row", [], [line(2, "X")], ["+2 X"]],
  ])("%s", (_case, rows, lines, expected) => {
    expect(settled(rows, lines)).toEqual(expected);
  });

  it("adds up with the other lines of the same printing, 99 copies at most", () => {
    expect(settled([], [line(2, "X"), line(1, "Y"), line(3, "X")])).toEqual([
      "+5 X",
      "+1 Y",
    ]);
    expect(settled([], [line(60, "X"), line(60, "X")])).toEqual(["+99 X"]);
  });

  it("gathers the rows of its printing, the first keeping its copies", () => {
    expect(
      settled(
        [
          held("a", 4),
          { ...held("c", 3), card: aDeckCard({ id: "c", scryfallId: "A" }) },
        ],
        [line(5, "A")]
      )
    ).toEqual(["a: 4 A", "c: 1 A"]);
  });

  it("gives its row the copies of a line that names none, when no other row is left", () => {
    expect(settled([held("a", 10)], [line(6, "A"), line(4)])).toEqual([
      "a: 10 A",
    ]);
  });

  it("gives them to that row, not to a printing the deck has yet to gain", () => {
    expect(
      settled([held("a", 10)], [line(3, "X"), line(6, "A"), line(4)])
    ).toEqual(["a: 10 A", "+3 X"]);
  });

  it("reads the printing of a row saved without one by its id", () => {
    const row = { ...held("A", 1), card: aDeckCard({ id: "A" }) };

    expect(settleLines([row], [line(1, "A")])).toEqual({
      rows: [{ row, quantity: 1, printing: null }],
      added: [],
    });
  });
});

describe("the copy a commander's slot holds", () => {
  it("takes no other copy: they go to the next row, or are added", () => {
    expect(settled([seated("a"), held("b", 1)], [line(4)])).toEqual([
      "a: 1 A",
      "b: 3 B",
    ]);
    expect(settled([seated("a")], [line(4)])).toEqual(["a: 1 A", "+3 any"]);
  });

  it("changes printing, and the other copies are added in it", () => {
    expect(settled([seated("a")], [line(3, "X")])).toEqual(["a: 1 X", "+2 X"]);
  });
});
