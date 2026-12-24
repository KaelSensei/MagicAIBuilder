/**
 * Adding several copies at once of a card the deck already holds.
 *
 * Deck-building context. A decklist line carries its number of copies, so the
 * row it lands on takes them all, up to the room the format's copy limit
 * leaves (CR 100.2a, CR 903.5b). The caller hears how many joined when fewer
 * than it asked for fit, a failed save puts the old number back, and an undo
 * returns to it.
 *
 * Sociable: the real store and deck client run; the fake deck API
 * (`src/test/fake-deck-client.ts`) answers the requests in memory.
 */
import { beforeEach, describe, expect, it } from "vitest";
import type { DeckFormat } from "@/lib/deck/formats";
import { useDeckStore, type CardAddition } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { DeckApiRefusal, installFakeDeckClient } from "@/test/fake-deck-client";
import { recordToasts } from "@/test/toast-recorder";

const deckApi = installFakeDeckClient();
recordToasts();

const DECK_ID = "deck-1";

const negate = (quantity: number): DeckCard =>
  aDeckCard({
    id: "negate-row",
    name: "Negate",
    typeLine: "Instant",
    oracleText: "Counter target noncreature spell.",
    quantity,
  });
const forest = (quantity: number): DeckCard =>
  aDeckCard({
    id: "forest-row",
    name: "Forest",
    typeLine: "Basic Land — Forest",
    oracleText: "({T}: Add {G}.)",
    quantity,
  });

/** Opens a deck of `format` holding this row as the active deck. */
function openDeck(format: DeckFormat, ...cards: DeckCard[]): void {
  useDeckStore.setState({
    decks: { [DECK_ID]: aDeck({ id: DECK_ID, format, cards }) },
    activeDeckId: DECK_ID,
    isSyncing: false,
    undoStack: [],
  });
}

/** Adds the card of `row` to the open deck, as a search result or a decklist line hands it. */
function add(row: DeckCard, addition?: CardAddition) {
  return useDeckStore.getState().addCard(
    aScryfallCard({
      name: row.name,
      type_line: row.typeLine,
      oracle_text: row.oracleText,
    }),
    addition
  );
}

/** The copies each row of `name` holds, in the deck's order. */
function copiesOf(name: string): readonly number[] {
  const deck = useDeckStore.getState().decks[DECK_ID];
  return (deck?.cards ?? [])
    .filter((card) => card.name === name)
    .map((card) => card.quantity);
}

beforeEach(() => {
  useDeckStore.setState({ decks: {}, activeDeckId: null, undoStack: [] });
});

describe("adding several copies of a card the deck already holds", () => {
  // CR 100.2a: a constructed deck may hold up to four cards with the same name.
  it("adds them all to its row, in one write of the new total", async () => {
    openDeck("modern", negate(1));

    const result = await add(negate(1), { quantity: 3 });

    expect(copiesOf("Negate")).toEqual([4]);
    expect(result).toEqual({ kind: "added" });
    expect(deckApi.updateCardQuantity).toHaveBeenCalledExactlyOnceWith(
      { deckId: DECK_ID },
      "negate-row",
      4
    );
    expect(deckApi.addCard).not.toHaveBeenCalled();
  });

  // CR 903.5b exempts basic lands from the singleton rule, so a stated number is always added.
  it("adds every basic land a decklist line names to the row already held", async () => {
    openDeck("commander", forest(5));

    const result = await add(forest(1), { quantity: 10 });

    expect(copiesOf("Forest")).toEqual([15]);
    expect(result).toEqual({ kind: "added" });
    expect(deckApi.updateCardQuantity).toHaveBeenCalledExactlyOnceWith(
      { deckId: DECK_ID },
      "forest-row",
      15
    );
  });

  // CR 100.2a: three Negate leave room for one more.
  it("adds the copies that fit and says how many joined when the row has less room", async () => {
    openDeck("modern", negate(3));

    const result = await add(negate(1), { quantity: 4 });

    expect(copiesOf("Negate")).toEqual([4]);
    expect(result).toEqual({
      kind: "partly-added",
      copies: 1,
      requested: 4,
      format: "modern",
    });
  });

  it("says how many copies joined when the deck held none and fewer than asked fit", async () => {
    openDeck("modern");

    const result = await add(negate(1), { quantity: 6 });

    expect(copiesOf("Negate")).toEqual([4]);
    expect(result).toEqual({
      kind: "partly-added",
      copies: 4,
      requested: 6,
      format: "modern",
    });
  });

  it("puts the row back to its exact number when the save fails, with nothing to undo", async () => {
    openDeck("commander", forest(5));
    deckApi.updateCardQuantity.mockRejectedValueOnce(new DeckApiRefusal(500));

    await add(forest(1), { quantity: 10 });

    expect(copiesOf("Forest")).toEqual([5]);
    expect(useDeckStore.getState().undoStack).toEqual([]);
  });
});

describe("undoing several copies added to a card the deck already holds", () => {
  it("returns the row to the number it held, on the server too", async () => {
    openDeck("commander", forest(5));
    await add(forest(1), { quantity: 10 });

    await useDeckStore.getState().undo();

    expect(copiesOf("Forest")).toEqual([5]);
    expect(deckApi.updateCardQuantity).toHaveBeenLastCalledWith(
      { deckId: DECK_ID },
      "forest-row",
      5
    );
    expect(useDeckStore.getState().undoStack).toEqual([]);
  });

  it("keeps the change to undo, and the copies, when the undo is not saved", async () => {
    openDeck("commander", forest(5));
    await add(forest(1), { quantity: 10 });
    const changes = useDeckStore.getState().undoStack;
    deckApi.updateCardQuantity.mockRejectedValueOnce(new DeckApiRefusal(500));

    await useDeckStore.getState().undo();

    expect(copiesOf("Forest")).toEqual([15]);
    expect(changes).toHaveLength(1);
    expect(useDeckStore.getState().undoStack).toEqual(changes);
  });

  it("comes after the undo of a later −, which is a change of its own", async () => {
    openDeck("commander", forest(5));
    await add(forest(1), { quantity: 10 });
    await useDeckStore.getState().updateCardQuantity("forest-row", -12);

    await useDeckStore.getState().undo();
    expect(copiesOf("Forest")).toEqual([15]);

    await useDeckStore.getState().undo();
    expect(copiesOf("Forest")).toEqual([5]);
    expect(useDeckStore.getState().undoStack).toEqual([]);
  });
});

describe("adding a built deck's row for a card the deck already holds (addDeckCard)", () => {
  it("adds every copy of the row that fits", async () => {
    openDeck("modern", negate(1));

    const outcome = await useDeckStore.getState().addDeckCard({
      ...negate(2),
      id: "built-row",
    });

    expect(copiesOf("Negate")).toEqual([3]);
    expect(outcome).toBe("added");
  });
});
