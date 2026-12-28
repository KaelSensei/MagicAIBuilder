/**
 * `loadDecks` for a player whose library is longer than one page of the
 * listing: the store holds every deck, or says how many are missing (I-01).
 */
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiDeck } from "@/lib/db/deck-api";
import {
  DeckApiRefusal,
  emptyApiDeck,
  installFakeDeckClient,
} from "@/test/fake-deck-client";
import { useDeckStore } from "./store";

const api = installFakeDeckClient();

/** Stores `count` decks, `deck-1` first, and returns them. */
function seedLibrary(count: number): readonly ApiDeck[] {
  const library = Array.from({ length: count }, (_, index) =>
    emptyApiDeck(`deck-${index + 1}`, `Deck ${index + 1}`)
  );
  for (const deck of library) api.seedDeck(deck);
  return library;
}

/** Answers the first page of a stored library, then refuses the second, once. */
function refuseSecondPageOnce(library: readonly ApiDeck[]): void {
  api.fetchDecks
    .mockResolvedValueOnce({
      decks: library.slice(0, 50),
      total: library.length,
      page: 0,
      limit: 50,
    })
    .mockRejectedValueOnce(new DeckApiRefusal(500, "Failed to fetch decks"));
}

beforeEach(() => {
  useDeckStore.setState({
    decks: {},
    activeDeckId: null,
    isSyncing: false,
    loadError: null,
    unlistedDeckCount: 0,
    isLibraryWhole: false,
    deckOpenError: null,
  });
});

describe("whether the store holds the whole library", () => {
  it("does not say so for a deck opened by its address, before the library is read", async () => {
    seedLibrary(1);

    await useDeckStore.getState().setActiveDeck("deck-1");

    expect(useDeckStore.getState().isLibraryWhole).toBe(false);
  });

  it("says so once every page came back", async () => {
    seedLibrary(63);

    await useDeckStore.getState().loadDecks();

    expect(useDeckStore.getState().isLibraryWhole).toBe(true);
  });

  it("does not when a page failed", async () => {
    refuseSecondPageOnce(seedLibrary(63));

    await useDeckStore.getState().loadDecks();

    expect(useDeckStore.getState().isLibraryWhole).toBe(false);
  });
});

describe("loadDecks over a library of several pages", () => {
  // A deck missing from the listing was dropped as deleted, so the builder
  // opened on the address of a player's oldest deck lost it.
  it("keeps the open deck when it is the oldest of 63", async () => {
    seedLibrary(63);
    await useDeckStore.getState().setActiveDeck("deck-63");

    await useDeckStore.getState().loadDecks();

    expect(useDeckStore.getState().getActiveDeck()?.name).toBe("Deck 63");
    expect(Object.keys(useDeckStore.getState().decks)).toHaveLength(63);
  });

  it("keeps what came back when a later page fails, and counts the decks that are missing", async () => {
    refuseSecondPageOnce(seedLibrary(63));

    await useDeckStore.getState().loadDecks();

    const { decks, unlistedDeckCount, loadError } = useDeckStore.getState();
    expect(Object.keys(decks)).toHaveLength(50);
    expect(unlistedDeckCount).toBe(13);
    expect(loadError).toBe("[fetchDecks] HTTP 500: Failed to fetch decks");
  });

  it("keeps the open deck when the page that lists it fails", async () => {
    const library = seedLibrary(63);
    await useDeckStore.getState().setActiveDeck("deck-63");
    refuseSecondPageOnce(library);

    await useDeckStore.getState().loadDecks();

    const { decks, unlistedDeckCount } = useDeckStore.getState();
    expect(useDeckStore.getState().getActiveDeck()?.name).toBe("Deck 63");
    expect(Object.keys(decks)).toHaveLength(51);
    expect(unlistedDeckCount).toBe(12);
  });

  it("counts no missing deck when the store already holds more than the player still owns", async () => {
    seedLibrary(65);
    await useDeckStore.getState().loadDecks();
    refuseSecondPageOnce(seedLibrary(63));

    await useDeckStore.getState().loadDecks();

    expect(Object.keys(useDeckStore.getState().decks)).toHaveLength(65);
    expect(useDeckStore.getState().unlistedDeckCount).toBe(0);
  });

  it("clears the failure and the missing count once every page comes back", async () => {
    refuseSecondPageOnce(seedLibrary(63));
    await useDeckStore.getState().loadDecks();

    await useDeckStore.getState().loadDecks();

    const { decks, unlistedDeckCount, loadError } = useDeckStore.getState();
    expect(Object.keys(decks)).toHaveLength(63);
    expect(unlistedDeckCount).toBe(0);
    expect(loadError).toBeNull();
  });

  it("moves a deck whose cards are loaded to the folder the listing names", async () => {
    api.seedDeck({
      ...emptyApiDeck("deck-1", "Goblins"),
      folderId: null,
    });
    await useDeckStore.getState().setActiveDeck("deck-1");
    api.seedDeck({
      ...emptyApiDeck("deck-1", "Goblins"),
      folderId: "folder-tribal",
    });

    await useDeckStore.getState().loadDecks();

    expect(useDeckStore.getState().getActiveDeck()?.folderId).toBe(
      "folder-tribal"
    );
  });

  it("gives a deck whose cards are loaded the builds the listing counts (I-55 6.5)", async () => {
    api.seedDeck(emptyApiDeck("deck-1", "Goblins"));
    await useDeckStore.getState().setActiveDeck("deck-1");
    const builds = { count: 2, brackets: { lowest: 1, highest: 3 } } as const;
    api.seedDeck({ ...emptyApiDeck("deck-1", "Goblins"), builds });

    await useDeckStore.getState().loadDecks();

    expect(useDeckStore.getState().getActiveDeck()?.builds).toEqual(builds);
  });

  it("dates a deck whose cards are loaded by its last edit on the server, so the newest edit sorts first", async () => {
    api.seedDeck({
      ...emptyApiDeck("deck-1", "Goblins"),
      updatedAt: "2026-12-01T00:00:00.000Z",
    });
    await useDeckStore.getState().setActiveDeck("deck-1");
    api.seedDeck({
      ...emptyApiDeck("deck-1", "Goblins"),
      updatedAt: "2026-12-22T00:00:00.000Z",
    });

    await useDeckStore.getState().loadDecks();

    expect(useDeckStore.getState().getActiveDeck()?.updatedAt).toEqual(
      new Date("2026-12-22T00:00:00.000Z")
    );
  });
});
