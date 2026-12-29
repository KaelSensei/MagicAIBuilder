/**
 * Undoing the printings a Bulk Edit changed: one request for every row, the command zone included,
 * and a row the player has changed or removed since keeps what they did (I-37 requirement 7.8).
 *
 * Sociable: the real store, write queue and deck client run; the fake deck API holds the saved deck.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiDeckCard } from "@/lib/db/deck-api";
import type { BulkEdit } from "@/lib/deck/bulk-edit";
import { useDeckStore } from "@/lib/deck/store";
import type { PrintingSource } from "@/lib/printing/printing-source";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  DeckApiRefusal,
  emptyApiDeck,
  installFakeDeckClient,
} from "@/test/fake-deck-client";
import { recordToasts } from "@/test/toast-recorder";

const api = installFakeDeckClient();
const toasts = recordToasts();
const store = () => useDeckStore.getState();
const DECK_ID = "deck-1";

/** The columns of a printing. */
const columns = (scryfallId: string, printingSource: PrintingSource) => ({
  scryfallId,
  imageUri: `https://img.test/${scryfallId}.webp`,
  artCropUri: `https://img.test/${scryfallId}-art.webp`,
  price: 2,
  priceEur: 1.7,
  printingSource,
});

/** A saved row in its old printing, `<id>-old`. */
function row(id: string, extra: Partial<ApiDeckCard> = {}): ApiDeckCard {
  return {
    ...aDeckCard({ id, name: id }),
    ...columns(`${id}-old`, "owned"),
    deckId: DECK_ID,
    isCommander: false,
    isPartner: false,
    zone: "main",
    notes: null,
    ...extra,
  };
}

const LEADER = row("leader", { category: "commander", isCommander: true });

/** A Bulk Edit that only takes these rows from their old printing to `<id>-new`. */
const reprinting = (...ids: readonly string[]): BulkEdit => ({
  removedCardIds: [],
  quantityChanges: [],
  printingChanges: ids.map((id) => ({
    cardId: id,
    from: columns(`${id}-old`, "owned"),
    to: columns(`${id}-new`, "explicit"),
  })),
  additions: [],
  commandZone: null,
});

/** The printing of every saved row, in the deck's order. */
const savedPrintings = () =>
  api.savedDeck(DECK_ID)?.cards.map((card) => card.scryfallId);

/** Why every saved row holds its printing, in the deck's order. */
const savedSources = () =>
  api.savedDeck(DECK_ID)?.cards.map((card) => card.printingSource);

beforeEach(async () => {
  api.seedDeck({
    ...emptyApiDeck(DECK_ID),
    version: 1,
    commanderId: "leader-old",
    commanderName: "leader",
    cards: [LEADER, row("bolt"), row("ring", { zone: "maybeboard" })],
  });
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  await store().setActiveDeck(DECK_ID);
  vi.clearAllMocks();
});

describe("the undo of a Bulk Edit that changed printings", () => {
  it("brings them all back in one request, and the commander's on the deck", async () => {
    await store().applyBulkEdit(reprinting("leader", "bolt", "ring"));
    expect(savedPrintings()).toEqual(["leader-new", "bolt-new", "ring-new"]);
    expect(savedSources()).toEqual(["explicit", "explicit", "explicit"]);
    expect(api.savedDeck(DECK_ID)?.commanderId).toBe("leader-new");

    await store().undo();

    expect(savedPrintings()).toEqual(["leader-old", "bolt-old", "ring-old"]);
    expect(savedSources()).toEqual(["owned", "owned", "owned"]);
    expect(api.savedDeck(DECK_ID)?.commanderId).toBe("leader-old");
    expect(store().decks[DECK_ID]?.commander?.scryfallId).toBe("leader-old");
    expect(api.applyCardChanges).toHaveBeenCalledTimes(2);
    expect(store().undoStack).toEqual([]);
    expect(store().isSyncing).toBe(false);
  });

  it("is not offered when the edit changed no printing", async () => {
    await store().applyBulkEdit({
      ...reprinting(),
      quantityChanges: [{ cardId: "bolt", quantity: 2 }],
    });

    expect(store().undoStack).toEqual([]);
  });

  it("leaves the printing picked for a card since", async () => {
    await store().applyBulkEdit(reprinting("bolt", "ring"));
    await store().swapCardPrinting(
      "bolt",
      aScryfallCard({ id: "bolt-picked", name: "bolt" })
    );

    await store().undo();

    expect(savedPrintings()).toEqual(["leader-old", "bolt-picked", "ring-old"]);
  });

  it("finds a card that was removed and put back since", async () => {
    await store().applyBulkEdit(reprinting("bolt"));
    await store().removeCard("bolt");
    await store().undo();

    await store().undo();

    expect(savedPrintings()?.toSorted()).toEqual([
      "bolt-old",
      "leader-old",
      "ring-old",
    ]);
  });

  it("sends nothing when none of its cards is left", async () => {
    await store().applyBulkEdit(reprinting("bolt"));
    await store().removeCard("bolt");
    useDeckStore.setState((state) => ({
      undoStack: state.undoStack.slice(0, -1),
    }));
    vi.clearAllMocks();

    await store().undo();

    expect(api.applyCardChanges).not.toHaveBeenCalled();
    expect(toasts).not.toHaveBeenCalled();
  });

  it("can be tried again when the server refused it, and changes nothing meanwhile", async () => {
    await store().applyBulkEdit(reprinting("bolt", "ring"));
    api.applyCardChanges.mockRejectedValueOnce(new DeckApiRefusal(500));

    await store().undo();

    expect(savedPrintings()).toEqual(["leader-old", "bolt-new", "ring-new"]);
    expect(toasts.mock.calls).toEqual([["error", expect.anything()]]);
    expect(store().isSyncing).toBe(false);

    await store().undo();

    expect(savedPrintings()).toEqual(["leader-old", "bolt-old", "ring-old"]);
  });
});
