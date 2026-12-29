/**
 * Saving the open deck's theme from the store (I-102 slice 2): the version it
 * carries, what a failure puts back, and what a deck another tab changed
 * shows. The fake deck API answers the store's requests as the routes do.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  DeckApiRefusal,
  emptyApiDeck,
  installFakeDeckClient,
} from "@/test/fake-deck-client";
import { recordToasts } from "@/test/toast-recorder";
import { installDeckWriteKeeper } from "./deck-write-keeper";
import {
  createGuestDeck,
  deserializeGuestDeck,
  GUEST_DECK_ID,
  GUEST_DECK_STORAGE_KEY,
} from "./guest-deck";
import { createSavingPause } from "./saving-pause";
import { useDeckStore } from "./store";
import type { DeckTheme } from "./theme-match";

const deckApi = installFakeDeckClient();
const addToast = recordToasts();

const DECK_ID = "deck-1";
const themeOf = (value: string): DeckTheme => ({
  handles: [{ kind: "creatureType", value }],
  match: "any",
  countBasics: false,
});
const DRAGONS = themeOf("Dragon");
const ELVES = themeOf("Elf");

const store = () => useDeckStore.getState();
const shownTheme = () => store().decks[DECK_ID]?.theme;

/** Holds the deck on the server and opens it, with the Elf theme saved. */
async function openElfDeck(): Promise<void> {
  deckApi.seedDeck({ ...emptyApiDeck(DECK_ID), theme: ELVES, version: 4 });
  await store().setActiveDeck(DECK_ID);
}

beforeEach(() => {
  addToast.mockClear();
  installDeckWriteKeeper(undefined);
  useDeckStore.setState({
    decks: {},
    activeDeckId: null,
    isSyncing: false,
    undoStack: [],
  });
});

describe("setTheme", () => {
  it("shows the stored theme when the deck opens, then saves another over the version read", async () => {
    await openElfDeck();
    expect(shownTheme()).toEqual(ELVES);

    await store().setTheme(DRAGONS);

    expect(deckApi.updateDeckTheme).toHaveBeenCalledWith(
      { deckId: DECK_ID, expectedVersion: 4 },
      DRAGONS
    );
    expect(deckApi.savedDeck(DECK_ID)).toMatchObject({
      theme: DRAGONS,
      version: 5,
    });
    expect(store().decks[DECK_ID]).toMatchObject({
      theme: DRAGONS,
      version: 5,
    });
    expect(store().isSyncing).toBe(false);
  });

  it("puts the last saved theme back and says so when the save fails", async () => {
    await openElfDeck();
    deckApi.updateDeckTheme.mockRejectedValueOnce(new DeckApiRefusal(500));

    await store().setTheme(DRAGONS);

    expect(shownTheme()).toEqual(ELVES);
    expect(addToast.mock.calls).toEqual([
      ["error", { key: "deck.sync.themeFailed" }],
    ]);
  });

  it("reloads the deck, and keeps the other tab's theme, when another tab wrote first", async () => {
    await openElfDeck();
    const goblins = themeOf("Goblin");
    deckApi.seedDeck({ ...emptyApiDeck(DECK_ID), theme: goblins, version: 5 });

    await store().setTheme(DRAGONS);

    expect(deckApi.savedDeck(DECK_ID)?.theme).toEqual(goblins);
    expect(store().decks[DECK_ID]).toMatchObject({
      theme: goblins,
      version: 5,
    });
    expect(addToast.mock.calls).toEqual([
      ["warning", { key: "deck.sync.conflictReloaded" }],
    ]);
  });

  it("recognises a theme whose answer was lost, whatever the order of its stored keys", async () => {
    await openElfDeck();
    const recovered = Promise.withResolvers<boolean>();
    installDeckWriteKeeper(
      createSavingPause({
        readDeck: (deckId) => fetchHeldDeck(deckId),
        onRefused: () => {},
        onRecovered: recovered.resolve,
      }).keeper
    );
    // The server saves the theme, orders its keys as PostgreSQL does, and the answer never comes.
    deckApi.updateDeckTheme.mockImplementationOnce(async () => {
      deckApi.seedDeck({
        ...emptyApiDeck(DECK_ID),
        theme: {
          match: "any",
          handles: [{ kind: "creatureType", value: "Dragon" }],
          countBasics: false,
        },
        version: 5,
      });
      throw new Error("offline");
    });

    await store().setTheme(DRAGONS);

    expect(await recovered.promise).toBe(true);
    expect(deckApi.updateDeckTheme).toHaveBeenCalledTimes(1);
    expect(store().decks[DECK_ID]).toMatchObject({
      theme: DRAGONS,
      version: 5,
    });
    expect(addToast).not.toHaveBeenCalled();
  });

  it("keeps a guest deck's theme in this browser and sends nothing", async () => {
    useDeckStore.setState({
      decks: { [GUEST_DECK_ID]: createGuestDeck() },
      activeDeckId: GUEST_DECK_ID,
    });

    await store().setTheme(DRAGONS);

    const kept = window.localStorage.getItem(GUEST_DECK_STORAGE_KEY);
    expect(deserializeGuestDeck(kept)?.theme).toEqual(DRAGONS);
    expect(deckApi.updateDeckTheme).not.toHaveBeenCalled();
  });
});

/** Reads the deck the fake holds, as the page's keeper reads it back. */
async function fetchHeldDeck(deckId: string) {
  const deck = deckApi.savedDeck(deckId);
  if (!deck) throw new Error("the fake holds no such deck");
  return deck;
}
