/**
 * An add that names its printing (`printing: "explicit"`) into a deck that
 * already holds the card in another printing: the deck keeps both, each in a
 * row of its own (I-62 slice 1, I-57 requirement 2.1). The copy limit still
 * counts every row of the name.
 *
 * Sociable: the real store and deck client run; the fake deck API answers the
 * requests in memory.
 */
import { beforeEach, describe, expect, it } from "vitest";
import type { DeckFormat } from "@/lib/deck/formats";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { installFakeDeckClient } from "@/test/fake-deck-client";
import { recordToasts } from "@/test/toast-recorder";

installFakeDeckClient();
recordToasts();

const DECK_ID = "deck-1";
const BOLT_2XM = aScryfallCard({
  id: "bolt-2xm",
  name: "Lightning Bolt",
  type_line: "Instant",
});
const ISLAND_NEO = aScryfallCard({
  id: "island-neo",
  name: "Island",
  type_line: "Basic Land — Island",
});

/** Opens a deck of `format` holding `row`. */
function openDeck(format: DeckFormat, row: DeckCard): void {
  useDeckStore.setState({
    decks: {
      [DECK_ID]: aDeck({ id: DECK_ID, format, cards: [row], cardRowCount: 1 }),
    },
    activeDeckId: DECK_ID,
    undoStack: [],
    gameChangerNames: new Set(),
    bannedNames: new Set(),
  });
}

/** `quantity` copies of Lightning Bolt in its M11 printing. */
const boltM11 = (quantity: number): DeckCard =>
  aDeckCard({
    id: "bolt-row",
    scryfallId: "bolt-m11",
    name: "Lightning Bolt",
    typeLine: "Instant",
    quantity,
  });

/** The open deck's rows, as `"<quantity> <printing>"`. */
function rowsHeld(): string[] {
  return (useDeckStore.getState().decks[DECK_ID]?.cards ?? []).map(
    (card) => `${card.quantity} ${card.scryfallId}`
  );
}

beforeEach(() => {
  useDeckStore.setState({ decks: {}, activeDeckId: null });
});

describe("adding a named printing of a card the deck holds in another one", () => {
  it("gives it a row of its own, with the quantity asked for", async () => {
    openDeck("modern", boltM11(2));

    const result = await useDeckStore
      .getState()
      .addCard(BOLT_2XM, { quantity: 2, printing: "explicit" });

    expect(result).toEqual({ kind: "added" });
    expect(rowsHeld()).toEqual(["2 bolt-m11", "2 bolt-2xm"]);
  });

  // CR 100.2a: four cards with the same name, whatever their printing.
  it("clamps that row to the copies the other printing leaves", async () => {
    openDeck("modern", boltM11(3));

    await useDeckStore
      .getState()
      .addCard(BOLT_2XM, { quantity: 4, printing: "explicit" });

    expect(rowsHeld()).toEqual(["3 bolt-m11", "1 bolt-2xm"]);
  });

  // CR 903.5b: a Commander deck holds one card of each name but basic lands.
  it("refuses it in a singleton deck", async () => {
    openDeck("commander", boltM11(1));

    const result = await useDeckStore
      .getState()
      .addCard(BOLT_2XM, { printing: "explicit" });

    expect(result).toEqual({ kind: "at-copy-limit", format: "commander" });
    expect(rowsHeld()).toEqual(["1 bolt-m11"]);
  });

  it("takes a basic land in a second printing", async () => {
    openDeck(
      "commander",
      aDeckCard({
        id: "island-row",
        scryfallId: "island-one",
        name: "Island",
        typeLine: "Basic Land — Island",
        quantity: 5,
      })
    );

    await useDeckStore
      .getState()
      .addCard(ISLAND_NEO, { quantity: 4, printing: "explicit" });

    expect(rowsHeld()).toEqual(["5 island-one", "4 island-neo"]);
  });

  it("raises the row that already holds that printing", async () => {
    openDeck("modern", boltM11(1));
    const { addCard } = useDeckStore.getState();

    await addCard(BOLT_2XM, { printing: "explicit" });
    await addCard(BOLT_2XM, { printing: "explicit" });

    expect(rowsHeld()).toEqual(["1 bolt-m11", "2 bolt-2xm"]);
  });

  it("still raises the row held when the add names no printing", async () => {
    openDeck("modern", boltM11(1));

    await useDeckStore.getState().addCard(BOLT_2XM);

    expect(rowsHeld()).toEqual(["2 bolt-m11"]);
  });
});
