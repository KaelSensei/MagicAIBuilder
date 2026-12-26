/**
 * How an edit is recognised in a deck read back from the server (I-71 slice
 * 11). A wrong yes tells the player "saved" for an edit the site never took;
 * a wrong no sends it to the conflict message.
 */
import { describe, expect, it } from "vitest";
import type { AddCardPayload, ApiDeck, ApiDeckCard } from "@/lib/db/deck-api";
import { emptyApiDeck } from "@/test/in-memory-deck-api";
import { addedRowIn, changedRowIn, removedRowIn } from "./deck-write-keeper";

function row(id: string, over: Partial<ApiDeckCard> = {}): ApiDeckCard {
  return {
    id,
    deckId: "deck-1",
    scryfallId: "island-printing",
    name: "Island",
    manaCost: "",
    cmc: 0,
    typeLine: "Basic Land — Island",
    oracleText: "",
    colorIdentity: [],
    isGameChanger: false,
    isBanned: false,
    price: null,
    imageUri: "",
    artCropUri: "",
    category: "land",
    quantity: 1,
    notes: null,
    isCommander: false,
    isPartner: false,
    zone: "main",
    ...over,
  };
}

const deckOf = (...cards: ApiDeckCard[]): ApiDeck => ({
  ...emptyApiDeck("deck-1"),
  cards,
});

describe("addedRowIn", () => {
  const ISLAND: AddCardPayload = {
    scryfallId: "island-printing",
    name: "Island",
  };
  const find = (payload: AddCardPayload, ...cards: ApiDeckCard[]) =>
    addedRowIn(payload, (rowId) => rowId === "held")(deckOf(...cards))?.id;

  it("finds the new row of the same printing in the main deck by default", () => {
    expect(find(ISLAND, row("held"), row("new"))).toBe("new");
  });

  it("finds it in the zone it was added to", () => {
    const main = row("a");
    const side = row("b", { zone: "sideboard" });
    expect(find({ ...ISLAND, zone: "sideboard" }, main, side)).toBe("b");
  });

  it.each([
    { what: "a row this browser already holds", other: row("held") },
    { what: "another printing", other: row("x", { scryfallId: "other" }) },
    { what: "another zone", other: row("x", { zone: "sideboard" }) },
  ])("does not take $what for it", ({ other }) => {
    expect(find(ISLAND, other)).toBeUndefined();
  });
});

describe("changedRowIn", () => {
  const isSaved = changedRowIn("a", { zone: "sideboard", quantity: 2 });

  it("finds the row once it holds every new value", () => {
    const changed = row("a", { zone: "sideboard", quantity: 2 });
    expect(isSaved(deckOf(row("b"), changed))).toEqual({});
  });

  it.each([
    { what: "only some of the values", card: row("a", { quantity: 2 }) },
    {
      what: "the values on another row",
      card: row("b", { zone: "sideboard", quantity: 2 }),
    },
  ])("does not take $what for it", ({ card }) => {
    expect(isSaved(deckOf(card))).toBeUndefined();
  });
});

describe("removedRowIn", () => {
  it("tells a row that is gone from one that is still there", () => {
    const isRemoved = removedRowIn("a");
    expect(isRemoved(deckOf(row("b")))).toEqual({});
    expect(isRemoved(deckOf(row("b"), row("a")))).toBeUndefined();
  });
});
