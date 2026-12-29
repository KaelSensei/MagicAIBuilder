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
  withCopiesSaved,
  withCopiesStep,
  withLeftOversTogether,
  withoutRefusedChanges,
  withRowRenamed,
  type ChangeBatch,
  type CopiesChange,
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
      type: "SET_QUANTITY",
      deckId: "deck-1",
      cardId,
      from: 2,
      to: 5,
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
      priceEur: null,
      printingSource: "legacy" as const,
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

const copies = (from: number, to: number, cardId = "forest"): CopiesChange => ({
  type: "SET_QUANTITY",
  deckId: "deck-1",
  cardId,
  from,
  to,
});

describe("a step of a row's copies", () => {
  it("goes on top of the stack when nothing of the row is being saved", () => {
    const step = copies(5, 6);

    expect(withCopiesStep([EARLIER], undefined, step)).toEqual({
      stack: [EARLIER, step],
      change: step,
    });
  });

  it("joins the steps still being saved, on top, from their first copies", () => {
    const saving = copies(5, 6);

    const { stack, change } = withCopiesStep(
      [EARLIER, saving, LATER],
      saving,
      copies(6, 7)
    );

    expect(stack).toEqual([EARLIER, LATER, copies(5, 7)]);
    expect(stack.at(-1)).toBe(change);
  });

  it("does not join steps the player already took back", () => {
    const step = copies(5, 6);

    expect(withCopiesStep([EARLIER], copies(5, 8), step).stack).toEqual([
      EARLIER,
      step,
    ]);
  });
});

describe("the steps of a row's copies, once settled", () => {
  it("end on the copies the server holds", () => {
    const change = copies(5, 7);

    expect(withCopiesSaved([EARLIER, change, LATER], change, 6)).toEqual([
      EARLIER,
      copies(5, 6),
      LATER,
    ]);
  });

  it("leave the stack when the row is back at its first copies", () => {
    const change = copies(5, 7);

    expect(withCopiesSaved([EARLIER, change, LATER], change, 5)).toEqual([
      EARLIER,
      LATER,
    ]);
  });

  it("change nothing for a write that left no undo", () => {
    const other = copies(5, 7);

    expect(withCopiesSaved([EARLIER, other], undefined, 5)).toEqual([
      EARLIER,
      other,
    ]);
  });
});
