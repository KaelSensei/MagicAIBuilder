/**
 * Undoing a change of a card's copies made with − or + in the deck editor.
 *
 * Deck-building context. Every press can be taken back. The presses made while
 * the row is still being saved come back together; the ones the server refused
 * leave nothing to undo, and an undo never goes past the format's copy limit.
 *
 * Sociable: the real store and deck client run; the fake deck API
 * (`src/test/fake-deck-client.ts`) answers the requests in memory.
 */
import { beforeEach, describe, expect, it } from "vitest";
import type { DeckFormat } from "@/lib/deck/formats";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { DeckApiRefusal, installFakeDeckClient } from "@/test/fake-deck-client";
import { recordToasts } from "@/test/toast-recorder";

const deckApi = installFakeDeckClient();
const addToast = recordToasts();

const DECK_ID = "deck-1";
const UNDO_APPLIED = ["info", { key: "deck.undo.applied" }];
const SAVE_FAILED = ["error", { key: "deck.sync.cardQuantityFailed" }];
const COPY_LIMIT = ["warning", { key: "deck.undo.copyLimit" }];

const forest = (quantity: number): DeckCard =>
  aDeckCard({
    id: "forest-row",
    name: "Forest",
    typeLine: "Basic Land — Forest",
    oracleText: "({T}: Add {G}.)",
    quantity,
  });
const negate = (quantity: number, id = "negate-row"): DeckCard =>
  aDeckCard({
    id,
    name: "Negate",
    typeLine: "Instant",
    oracleText: "Counter target noncreature spell.",
    quantity,
  });

const store = () => useDeckStore.getState();

/** Opens a deck of `format` holding these rows as the active deck. */
function openDeck(format: DeckFormat, ...cards: DeckCard[]): void {
  useDeckStore.setState({
    decks: { [DECK_ID]: aDeck({ id: DECK_ID, format, cards }) },
    activeDeckId: DECK_ID,
    isSyncing: false,
    undoStack: [],
  });
}

/** The copies the row holds on screen; undefined once it left the deck. */
const copies = (rowId: string): number | undefined =>
  store().decks[DECK_ID]?.cards.find((card) => card.id === rowId)?.quantity;

/** The copies the server was last asked to hold. */
const lastSaved = (): number | undefined =>
  deckApi.updateCardQuantity.mock.lastCall?.[2];

/** One press on + (1) or − (−1) of a row. */
const press = (rowId: string, delta: 1 | -1) =>
  store().updateCardQuantity(rowId, delta);

beforeEach(() => {
  addToast.mockClear();
  useDeckStore.setState({ decks: {}, activeDeckId: null, undoStack: [] });
});

describe("undoing a press on + or −", () => {
  it.each([
    { sign: "+", delta: 1 as const, after: 6 },
    { sign: "−", delta: -1 as const, after: 4 },
  ])(
    "gives the row back its copies after $sign, on the server too",
    async ({ delta, after }) => {
      openDeck("commander", forest(5));
      await press("forest-row", delta);
      expect(copies("forest-row")).toBe(after);

      await store().undo();

      expect(copies("forest-row")).toBe(5);
      expect(lastSaved()).toBe(5);
      expect(store().undoStack).toEqual([]);
      expect(addToast.mock.calls).toEqual([UNDO_APPLIED]);
    }
  );
});

describe("a press the server refuses", () => {
  it("puts the copies back and leaves nothing to undo", async () => {
    openDeck("commander", forest(5));
    deckApi.updateCardQuantity.mockRejectedValueOnce(new DeckApiRefusal(500));

    await press("forest-row", 1);

    expect(copies("forest-row")).toBe(5);
    expect(store().undoStack).toEqual([]);
    expect(addToast.mock.calls).toEqual([SAVE_FAILED]);
  });

  it("keeps the change to undo when it is the undo that is refused", async () => {
    openDeck("commander", forest(5));
    await press("forest-row", 1);
    deckApi.updateCardQuantity.mockRejectedValueOnce(new DeckApiRefusal(500));

    await store().undo();
    expect(copies("forest-row")).toBe(6);
    expect(addToast.mock.calls).toEqual([SAVE_FAILED]);

    await store().undo();
    expect(copies("forest-row")).toBe(5);
    expect(store().undoStack).toEqual([]);
  });
});

describe("several presses on one card", () => {
  it("come back one by one when each was saved before the next", async () => {
    openDeck("commander", forest(5));
    await press("forest-row", 1);
    await press("forest-row", 1);

    await store().undo();

    expect(copies("forest-row")).toBe(6);
  });

  it("come back together when they were made while the card was being saved", async () => {
    openDeck("commander", forest(5));
    await Promise.all([
      press("forest-row", 1),
      press("forest-row", 1),
      press("forest-row", 1),
    ]);
    expect(copies("forest-row")).toBe(8);

    await store().undo();

    expect(copies("forest-row")).toBe(5);
    expect(store().undoStack).toEqual([]);
  });

  it("leave nothing to undo when they end on the copies the card had", async () => {
    openDeck("commander", forest(5));

    await Promise.all([press("forest-row", 1), press("forest-row", -1)]);

    expect(store().undoStack).toEqual([]);
  });

  it("come back from the copies that were saved when the last press is refused", async () => {
    openDeck("commander", forest(5));
    deckApi.updateCardQuantity
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new DeckApiRefusal(500));
    await Promise.all([press("forest-row", 1), press("forest-row", 1)]);
    expect(copies("forest-row")).toBe(6);

    await store().undo();

    expect(copies("forest-row")).toBe(5);
    expect(store().undoStack).toEqual([]);
  });

  it("can be undone once the last of them, back to the first number, is refused", async () => {
    openDeck("commander", forest(5));
    deckApi.updateCardQuantity
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new DeckApiRefusal(500));
    await Promise.all([press("forest-row", 1), press("forest-row", -1)]);
    expect(copies("forest-row")).toBe(6);

    await store().undo();

    expect(copies("forest-row")).toBe(5);
  });

  it("are a change of their own after an undo made before the first was saved", async () => {
    openDeck("commander", forest(5));
    const first = press("forest-row", 1);
    const undone = store().undo();
    const second = press("forest-row", 1);
    await Promise.all([first, undone, second]);
    expect(copies("forest-row")).toBe(6);

    await store().undo();

    expect(copies("forest-row")).toBe(5);
    expect(lastSaved()).toBe(5);
    expect(store().undoStack).toEqual([]);
  });

  it("stay apart from the presses on another card, the last card pressed first", async () => {
    openDeck("modern", forest(5), negate(1));
    await Promise.all([
      press("forest-row", 1),
      press("negate-row", 1),
      press("forest-row", 1),
    ]);

    await store().undo();
    expect(copies("forest-row")).toBe(5);
    expect(copies("negate-row")).toBe(2);

    await store().undo();
    expect(copies("negate-row")).toBe(1);
  });
});

describe("what an undo of copies leaves alone", () => {
  // CR 100.2a: a constructed deck may hold up to four cards with the same name.
  it("goes back only as far as the copy limit allows, and says so", async () => {
    openDeck("modern", negate(4));
    await Promise.all([press("negate-row", -1), press("negate-row", -1)]);
    // Another printing joined by a way that leaves no undo.
    useDeckStore.setState({
      decks: {
        [DECK_ID]: aDeck({
          id: DECK_ID,
          format: "modern",
          cards: [negate(2), negate(1, "other-printing")],
        }),
      },
    });

    await store().undo();

    expect(copies("negate-row")).toBe(3);
    expect(store().undoStack).toEqual([]);
    expect(addToast.mock.calls).toEqual([COPY_LIMIT]);
  });

  // CR 903.5b: one copy in a singleton deck; an import can leave two.
  it("does not bring back a copy the format never allowed, and says so", async () => {
    openDeck("commander", negate(2));
    await press("negate-row", -1);

    await store().undo();

    expect(copies("negate-row")).toBe(1);
    expect(store().undoStack).toEqual([]);
    expect(addToast.mock.calls).toEqual([COPY_LIMIT]);
  });

  it("keeps the copies a later change without an undo gave the row", async () => {
    openDeck("commander", forest(5));
    await press("forest-row", 1);
    await store().addDeckCard(forest(3));
    expect(copies("forest-row")).toBe(9);

    await store().undo();

    expect(copies("forest-row")).toBe(9);
    expect(store().undoStack).toEqual([]);
    expect(addToast).not.toHaveBeenCalled();
  });

  it("does nothing for a card that left the deck without an undo", async () => {
    openDeck("commander", forest(5));
    await press("forest-row", 1);
    useDeckStore.setState({
      decks: { [DECK_ID]: aDeck({ id: DECK_ID, format: "commander" }) },
    });

    await store().undo();

    expect(store().undoStack).toEqual([]);
    expect(addToast).not.toHaveBeenCalled();
  });

  it("changes the deck of the press, not the one opened since", async () => {
    openDeck("commander", forest(5));
    await press("forest-row", 1);
    useDeckStore.setState((state) => ({
      decks: { ...state.decks, "deck-2": aDeck({ id: "deck-2" }) },
      activeDeckId: "deck-2",
    }));

    await store().undo();

    expect(copies("forest-row")).toBe(5);
    expect(store().activeDeckId).toBe("deck-2");
  });
});

describe("a card removed after a press on it", () => {
  it("comes back, then gets its first copies back under its new row", async () => {
    openDeck("commander", forest(5));
    await press("forest-row", 1);
    await store().removeCard("forest-row");

    await store().undo();
    await store().undo();

    expect(store().decks[DECK_ID]?.cards.map((card) => card.quantity)).toEqual([
      5,
    ]);
    expect(store().undoStack).toEqual([]);
  });
});
