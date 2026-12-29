/** What each press does to the wanted list on the page (I-56 slice 1). */
import { describe, expect, it } from "vitest";
import { WANTED_DEFAULTS } from "./wanted-item";
import type { WantedRow } from "./wanted-list";
import {
  lastRemoved,
  moved,
  withAdded,
  withChanged,
  withoutRemoved,
  withPart,
  withRemoved,
  withRestored,
  type WantedListView,
} from "./wanted-list-view";

const row = (id: string): WantedRow => ({
  item: {
    ...WANTED_DEFAULTS,
    id,
    oracleId: `oracle-${id}`,
    cardName: id,
    scryfallId: `printing-${id}`,
    setCode: "cmm",
    collectorNumber: "1",
    position: 0,
    source: "manual",
  },
  facts: { state: "unknown" },
});
const listed = (...ids: readonly string[]) =>
  withPart(null, { rows: ids.map(row), total: ids.length, next: null });
/** The lines, a removed one in brackets. */
const lines = ({ entries }: WantedListView) =>
  entries.map(({ row: { item }, isRemoved }) =>
    isRemoved ? `(${item.id})` : item.id
  );

describe("the wanted list on the page", () => {
  it("grows part by part, and shows once an item that comes twice", () => {
    const first = withPart(null, {
      rows: [row("a"), row("b")],
      total: 3,
      next: 7,
    });
    const all = withPart(first, {
      rows: [row("b"), row("c")],
      total: 3,
      next: null,
    });

    expect(first).toMatchObject({ total: 3, next: 7 });
    expect(lines(all)).toEqual(["a", "b", "c"]);
    expect(all.next).toBeNull();
  });

  it("shows a card added first", () => {
    const view = withAdded(listed("a"), row("b"));

    expect(lines(view)).toEqual(["b", "a"]);
    expect(view.total).toBe(2);
  });

  it("shows a change, with the facts it had unless the printing changed", () => {
    const item = { ...row("a").item, quantity: 4 };
    const view = listed("a", "b");

    const changed = withChanged(view, { item, facts: null });
    expect(changed.entries[0].row).toEqual({
      item,
      facts: { state: "unknown" },
    });
    expect(changed.entries[1]).toEqual(view.entries[1]);
    expect(
      withChanged(view, { item, facts: { state: "gone" } }).entries[0].row.facts
    ).toEqual({ state: "gone" });
  });

  it.each([
    ["b", "up", ["b", "a", "c"], null, 1],
    ["c", "up", ["a", "c", "b"], "a", 2],
    ["a", "down", ["b", "a", "c"], "b", 2],
    ["b", "down", ["a", "c", "b"], "c", 3],
  ] as const)("moves %s %s", (id, direction, order, after, place) => {
    const move = moved(listed("a", "b", "c"), id, direction);

    expect(move && lines(move.view)).toEqual(order);
    expect(move).toMatchObject({ after, place });
  });

  it("moves nothing past an end, nor what it does not show", () => {
    const view = listed("a", "b");

    expect(moved(view, "a", "up")).toBeNull();
    expect(moved(view, "b", "down")).toBeNull();
    expect(moved(view, "z", "up")).toBeNull();
    expect(moved(view, "z", "down")).toBeNull();
  });

  it("moves past the line of a removed card, which is no item", () => {
    const view = withRemoved(listed("a", "b", "c"), "b");
    const move = moved(view, "c", "up");

    expect(move && lines(move.view)).toEqual(["c", "(b)", "a"]);
    expect(move).toMatchObject({ after: null, place: 1 });
  });

  it("leaves the line of the last removal only, and puts that card back where it was", () => {
    const once = withRemoved(listed("a", "b", "c"), "a");
    const twice = withRemoved(once, "c");

    expect(lines(once)).toEqual(["(a)", "b", "c"]);
    expect(lastRemoved(once)).toEqual({ row: row("a"), after: null });
    expect(lines(twice)).toEqual(["b", "(c)"]);
    expect(lastRemoved(twice)).toEqual({ row: row("c"), after: "b" });
    expect(twice.total).toBe(1);

    const back = withRestored(twice, row("c2"));
    expect(lines(back)).toEqual(["b", "c2"]);
    expect(back.total).toBe(2);
    expect(lastRemoved(back)).toBeNull();
  });

  it("drops the line of a card that is wanted again under another line", () => {
    const view = withoutRemoved(withRemoved(listed("a", "b"), "a"));

    expect(lines(view)).toEqual(["b"]);
    expect(view.total).toBe(1);
  });
});
