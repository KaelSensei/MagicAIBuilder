/**
 * What is left of a grouped entry of the undo stack once some of its cards
 * were refused, on the way out or on the way back.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import {
  changedCardId,
  moveOf,
  recategorizationOf,
  removalOf,
  withLeftOversTogether,
  withoutRefusedChanges,
  withRowRenamed,
  type ChangeBatch,
  type DeckChange,
  type PrintingBatch,
} from "./change-batch";

const moved = (cardId: string): DeckChange => ({
  type: "MOVE_ZONE",
  deckId: "deck-1",
  cardId,
  from: "main",
  to: "maybeboard",
});
const removed = (id: string): DeckChange => ({
  type: "REMOVE_CARD",
  deckId: "deck-1",
  card: aDeckCard({ id }),
});
const batchOf = (...changes: readonly DeckChange[]): ChangeBatch => ({
  type: "BATCH",
  deckId: "deck-1",
  changes,
});

const EARLIER = moved("earlier");
const LATER = moved("later");

describe("the row a change is about", () => {
  it("is named by the change, or by the card it holds", () => {
    expect(changedCardId(moved("a"))).toBe("a");
    expect(changedCardId(removed("b"))).toBe("b");
  });
});

describe("the entry of a bulk action", () => {
  it("holds each card removed, as it was", () => {
    const bolt = aDeckCard({ id: "bolt", quantity: 3 });
    const ring = aDeckCard({ id: "ring", zone: "sideboard" });

    expect(removalOf("deck-1", [bolt, ring])).toEqual({
      type: "BATCH",
      deckId: "deck-1",
      changes: [
        { type: "REMOVE_CARD", deckId: "deck-1", card: bolt },
        { type: "REMOVE_CARD", deckId: "deck-1", card: ring },
      ],
    });
  });

  it("holds the zone each moved card came from", () => {
    const bolt = aDeckCard({ id: "bolt", zone: "main" });
    const ring = aDeckCard({ id: "ring", zone: "sideboard" });

    expect(moveOf("deck-1", [bolt, ring], "maybeboard")).toEqual({
      type: "BATCH",
      deckId: "deck-1",
      changes: [
        {
          type: "MOVE_ZONE",
          deckId: "deck-1",
          cardId: "bolt",
          from: "main",
          to: "maybeboard",
        },
        {
          type: "MOVE_ZONE",
          deckId: "deck-1",
          cardId: "ring",
          from: "sideboard",
          to: "maybeboard",
        },
      ],
    });
  });
});

describe("the entry of a change of category", () => {
  it("holds the category each card had", () => {
    const bolt = aDeckCard({ id: "bolt", category: "instant" });
    const ring = aDeckCard({ id: "ring", category: "ramp" });

    expect(recategorizationOf("deck-1", [bolt, ring], "removal")).toEqual({
      type: "BATCH",
      deckId: "deck-1",
      changes: [
        {
          type: "SET_CATEGORY",
          deckId: "deck-1",
          cardId: "bolt",
          from: "instant",
          to: "removal",
        },
        {
          type: "SET_CATEGORY",
          deckId: "deck-1",
          cardId: "ring",
          from: "ramp",
          to: "removal",
        },
      ],
    });
  });
});

describe("a row that has another id", () => {
  it("is named by its new id in every kind of change", () => {
    const raised = (cardId: string): DeckChange => ({
      type: "RAISE_QUANTITY",
      deckId: "deck-1",
      cardId,
      previousQuantity: 2,
    });
    const added = (id: string): DeckChange => ({
      type: "ADD_CARD",
      deckId: "deck-1",
      card: aDeckCard({ id }),
    });

    expect(
      withRowRenamed(
        [added("old"), raised("old"), moved("old"), removed("old")],
        "old",
        "new"
      )
    ).toEqual([added("new"), raised("new"), moved("new"), removed("new")]);
  });

  it("is followed inside a batch, beside the other rows", () => {
    expect(
      withRowRenamed(
        [batchOf(moved("a"), moved("old"), removed("b"))],
        "old",
        "new"
      )
    ).toEqual([batchOf(moved("a"), moved("new"), removed("b"))]);
  });

  it("is followed among the rows whose printing one edit changed", () => {
    const printing = (scryfallId: string) => ({
      scryfallId,
      imageUri: "",
      artCropUri: "",
      price: null,
    });
    const reprinted = (...cardIds: readonly string[]): PrintingBatch => ({
      type: "SET_PRINTINGS",
      deckId: "deck-1",
      changes: cardIds.map((cardId) => ({
        cardId,
        from: printing("a"),
        to: printing("b"),
      })),
    });

    expect(withRowRenamed([reprinted("a", "old")], "old", "new")).toEqual([
      reprinted("a", "new"),
    ]);
  });

  it("leaves the entries about other rows as the same objects", () => {
    const batch = batchOf(moved("a"), moved("b"));

    const stack = withRowRenamed([EARLIER, batch, moved("old")], "old", "new");

    expect(stack[0]).toBe(EARLIER);
    expect(stack[1]).toBe(batch);
  });
});

describe("a saved batch", () => {
  it("keeps its place in the stack, without the cards refused", () => {
    const batch = batchOf(moved("a"), removed("b"), moved("c"));

    expect(
      withoutRefusedChanges([EARLIER, batch, LATER], batch, new Set(["b"]))
    ).toEqual([EARLIER, batchOf(moved("a"), moved("c")), LATER]);
  });

  it("stays the same entry when nothing was refused", () => {
    const batch = batchOf(moved("a"));

    expect(withoutRefusedChanges([EARLIER, batch], batch, new Set())[1]).toBe(
      batch
    );
  });

  it("leaves the stack when every card was refused", () => {
    const batch = batchOf(moved("a"), moved("b"));

    expect(
      withoutRefusedChanges([EARLIER, batch], batch, new Set(["a", "b"]))
    ).toEqual([EARLIER]);
  });

  it("does not come back when it was undone meanwhile", () => {
    const batch = batchOf(moved("a"), moved("b"));

    expect(withoutRefusedChanges([EARLIER], batch, new Set(["a"]))).toEqual([
      EARLIER,
    ]);
  });
});

describe("an undone batch", () => {
  it("leaves the stack alone when every change was taken back", () => {
    expect(
      withLeftOversTogether([EARLIER], batchOf(moved("a"), moved("b")))
    ).toEqual({ stack: [EARLIER], changes: [] });
  });

  it("puts the changes that failed back as one entry, on top", () => {
    const [a, b, c] = [moved("a"), moved("b"), moved("c")];

    expect(
      withLeftOversTogether([EARLIER, c, a, LATER], batchOf(a, b, c))
    ).toEqual({
      stack: [EARLIER, LATER, batchOf(a, c)],
      changes: [a, c],
    });
  });
});
