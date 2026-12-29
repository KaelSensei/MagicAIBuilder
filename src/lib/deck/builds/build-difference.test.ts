/**
 * What tells two lists of a deck apart (I-55 3.6, 3.8): each difference is said once, by its kind.
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import {
  differenceBetween,
  differenceCount,
  isOtherPrinting,
} from "./build-difference";
import { buildCardOf } from "./build-rows";

type Overrides = Partial<NewDeckCard>;
const card = (name: string, quantity = 1, over: Overrides = {}) =>
  buildCardOf(newDeckCard(name, { quantity, ...over }));
const side = (name: string, quantity = 1, over: Overrides = {}) =>
  card(name, quantity, { zone: "sideboard", ...over });
const leader = (name: string) =>
  card(name, 1, { isCommander: true, category: "commander" });

type List = ReturnType<typeof card>[];
const rows = (before: List, after: List) =>
  differenceBetween(before, after).rows.map(
    ({ kind, name, quantity, from, to }) =>
      `${kind} ${quantity} ${name}: ${from ?? "-"} > ${to ?? "-"}`
  );

describe("differenceBetween", () => {
  it("tells a card out from a card in", () => {
    expect(rows([card("Rhystic Study")], [card("Mystic Remora")])).toEqual([
      "in 1 Mystic Remora: - > main",
      "out 1 Rhystic Study: main > -",
    ]);
  });

  it("reports a card of another zone as moved, not as out and in", () => {
    expect(rows([card("Sol Ring")], [side("Sol Ring")])).toEqual([
      "move 1 Sol Ring: main > sideboard",
    ]);
  });

  it("splits the copies that moved from those that left", () => {
    expect(rows([card("Opt", 4)], [card("Opt", 1), side("Opt", 2)])).toEqual([
      "move 2 Opt: main > sideboard",
      "out 1 Opt: main > -",
    ]);
  });

  it("splits the copies that moved from those that came", () => {
    expect(rows([card("Opt", 1)], [side("Opt", 3)])).toEqual([
      "move 1 Opt: main > sideboard",
      "in 2 Opt: - > sideboard",
    ]);
  });

  it("adds a line in a second zone as cards in", () => {
    expect(rows([card("Opt", 2)], [card("Opt", 2), side("Opt", 1)])).toEqual([
      "in 1 Opt: - > sideboard",
    ]);
  });

  it("reports other copies of a line with the copies of both lists", () => {
    const [row] = differenceBetween(
      [card("Forest", 6)],
      [card("Forest", 4)]
    ).rows;
    expect(row).toMatchObject({
      kind: "quantity",
      quantity: 2,
      before: { quantity: 6 },
      after: { quantity: 4 },
    });
  });

  it("reports another printing with both printings", () => {
    const [row] = differenceBetween(
      [card("Sol Ring", 1, { scryfallId: "old" })],
      [card("Sol Ring", 1, { scryfallId: "new" })]
    ).rows;
    expect(row).toMatchObject({
      kind: "printing",
      before: { scryfallId: "old" },
      after: { scryfallId: "new" },
    });
  });

  it("says when a card that moves changes printing too", () => {
    const moved = (scryfallId: string) =>
      differenceBetween(
        [card("Sol Ring", 1, { scryfallId: "old" })],
        [side("Sol Ring", 1, { scryfallId })]
      ).rows.map(isOtherPrinting);
    expect(moved("new")).toEqual([true]);
    expect(moved("old")).toEqual([false]);
  });

  it("reads a line with two printings the same in any order", () => {
    const one = card("Forest", 3, { scryfallId: "a" });
    const two = card("Forest", 2, { scryfallId: "b" });
    expect(rows([one, two], [two, one])).toEqual([]);
  });

  it("names each command-zone slot that changed, and what became of the cards", () => {
    const before = [leader("Atraxa"), card("Kenrith")];
    const after = [leader("Kenrith"), card("Atraxa")];
    const difference = differenceBetween(before, after);
    expect(difference.slots).toEqual([
      { slot: "commander", before: "Atraxa", after: "Kenrith" },
    ]);
    expect(rows(before, after)).toEqual([
      "move 1 Atraxa: commander > main",
      "move 1 Kenrith: main > commander",
    ]);
  });

  it("counts a new commander once, in its slot", () => {
    const difference = differenceBetween(
      [leader("Atraxa")],
      [leader("Kenrith")]
    );
    expect(difference.rows).toHaveLength(2);
    expect(differenceCount(difference)).toBe(1);
  });

  it("finds nothing between a list and itself", () => {
    const list = [leader("Atraxa"), card("Forest", 6), side("Opt")];
    const same = differenceBetween(list, list.toReversed());
    expect(differenceCount(same)).toBe(0);
    expect(same).toEqual({ slots: [], rows: [] });
  });

  it("gives the same order whatever the order of the rows", () => {
    const before = [card("B"), card("A"), side("C")];
    const after = [card("E"), card("D"), card("C")];
    expect(rows(before, after)).toEqual(
      rows(before.toReversed(), after.toReversed())
    );
  });
});
