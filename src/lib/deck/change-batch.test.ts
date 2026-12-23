/**
 * What is left of a grouped entry of the undo stack once some of its cards
 * were refused, on the way out or on the way back.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import {
  changedCardId,
  moveOf,
  removalOf,
  withLeftOversTogether,
  withoutRefusedChanges,
  type ChangeBatch,
  type DeckChange,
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
