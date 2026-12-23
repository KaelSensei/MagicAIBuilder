/**
 * The rules of a selection of cards in the deck editor: one card at a time, a
 * range with Shift, and only cards the player can see.
 */
import { describe, expect, it } from "vitest";
import {
  NO_CARD_SELECTED,
  withCardToggled,
  withinCards,
  withRangeTo,
  type CardSelection,
} from "./card-selection";

const ORDER = ["a", "b", "c", "d", "e"];

/** The selection after a plain press on each card, in turn. */
function pressed(...cardIds: readonly string[]): CardSelection {
  return cardIds.reduce(withCardToggled, NO_CARD_SELECTED);
}

const idsOf = (selection: CardSelection): readonly string[] =>
  [...selection.ids].toSorted((a, b) => a.localeCompare(b));

describe("a press on a card", () => {
  it("is the first of a selection that opens with no card", () => {
    expect(idsOf(NO_CARD_SELECTED)).toEqual([]);
    expect(NO_CARD_SELECTED.lastPressed).toBeNull();
  });

  it("ticks it, and unticks it the next time", () => {
    expect(idsOf(pressed("a", "c"))).toEqual(["a", "c"]);
    expect(idsOf(pressed("a", "c", "a"))).toEqual(["c"]);
  });
});

describe("a Shift press on a card", () => {
  it("ticks every card from the last one pressed, both included", () => {
    expect(idsOf(withRangeTo(pressed("b"), "d", ORDER))).toEqual([
      "b",
      "c",
      "d",
    ]);
  });

  it("works upwards too", () => {
    expect(idsOf(withRangeTo(pressed("d"), "b", ORDER))).toEqual([
      "b",
      "c",
      "d",
    ]);
  });

  it("leaves a card of the range that was ticked before ticked", () => {
    expect(idsOf(withRangeTo(pressed("c", "a"), "d", ORDER))).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  it("unticks the range when the last press unticked its card", () => {
    const all = pressed("a", "b", "c", "d", "e");

    expect(idsOf(withRangeTo(withCardToggled(all, "b"), "d", ORDER))).toEqual([
      "a",
      "e",
    ]);
  });

  it("starts the next range from the card it was made on", () => {
    const first = withRangeTo(pressed("a"), "b", ORDER);

    expect(idsOf(withRangeTo(first, "d", ORDER))).toEqual(["a", "b", "c", "d"]);
  });

  it("toggles the one card when no card was pressed before, or when that card is out of sight", () => {
    expect(idsOf(withRangeTo(NO_CARD_SELECTED, "c", ORDER))).toEqual(["c"]);
    expect(idsOf(withRangeTo(pressed("z"), "c", ORDER))).toEqual(["c", "z"]);
  });
});

describe("a card that leaves the list", () => {
  it("leaves the selection, the last one pressed or not", () => {
    expect(idsOf(withinCards(pressed("a", "c"), ["a", "b"]))).toEqual(["a"]);
    expect(idsOf(withinCards(pressed("a", "c"), ["b", "c"]))).toEqual(["c"]);
  });

  it("is no longer where a range starts", () => {
    const selection = withinCards(pressed("a", "c"), ["a", "b", "d"]);

    expect(idsOf(withRangeTo(selection, "d", ["a", "b", "d"]))).toEqual([
      "a",
      "d",
    ]);
  });

  it("changes nothing when every ticked card is still there", () => {
    const selection = pressed("a", "c");
    // "Select all" leaves no last card. A new object each time would make the
    // hook, which prunes while it renders, render without end.
    const all: CardSelection = { ids: new Set(ORDER), lastPressed: null };

    expect(withinCards(selection, ORDER)).toBe(selection);
    expect(withinCards(all, ORDER)).toBe(all);
  });

  it("forgets the start of a range that is no longer listed, ticked or not", () => {
    const selection = withinCards(pressed("a", "b", "b"), ["a", "c", "d"]);

    expect(idsOf(withRangeTo(selection, "d", ["a", "b", "c", "d"]))).toEqual([
      "a",
      "d",
    ]);
  });
});
