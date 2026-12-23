/**
 * The browser's saved-game store: the port's contract, then what only a browser does: damaged
 * text, a game another version of the app wrote, and a storage that is blocked.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import {
  createBrowserSavedGameStore,
  type SavedGameStorage,
} from "./browser-saved-game-store";
import { SAVED_GAME_STORE_CONTRACT_CASES } from "./testing/saved-game-store-contract";
import {
  aPlayedDeck,
  aRunningGame,
  aSavedGame,
  SAVED_AT,
} from "./testing/saved-game-samples";
import { gameToSave } from "./saved-game";

const SLOT = { accountId: "ada", deckId: "deck-1" };

/** A browser storage in a map, whose texts a test can read and damage. */
function aStorage() {
  const texts = new Map<string, string>();
  let isFull = false;
  const storage: SavedGameStorage = {
    getItem: (key) => texts.get(key) ?? null,
    setItem: (key, text) => {
      if (isFull) throw new DOMException("Full", "QuotaExceededError");
      texts.set(key, text);
    },
    removeItem: (key) => {
      texts.delete(key);
    },
  };
  return {
    storage,
    fill: () => {
      isFull = true;
    },
    /** The one text held. */
    text: () => [...texts.values()].join(""),
    /** Rewrites every text held. */
    rewrite: (change: (text: string) => string) => {
      for (const [key, text] of texts) texts.set(key, change(text));
    },
  };
}

describe("browser saved-game store", () => {
  for (const contractCase of SAVED_GAME_STORE_CONTRACT_CASES) {
    it(contractCase.name, () => {
      const { storage, fill } = aStorage();
      expect(() =>
        contractCase.run({
          store: createBrowserSavedGameStore(() => storage),
          refuseWrites: fill,
        })
      ).not.toThrow();
    });
  }

  it.each([
    ["cut short", (text: string) => text.slice(0, -20)],
    ["not a game", () => "[]"],
    [
      "from a version of the app this one does not know",
      (text: string) => text.replace('"version":1', '"version":2'),
    ],
    [
      "of a shape the game does not have",
      (text: string) => text.replace('"phase":"Draw"', '"phase":"Brunch"'),
    ],
    [
      "of a mulligan asking for more cards than the hand holds",
      (text: string) => text.replace('"cardsToBottom":0', '"cardsToBottom":60'),
    ],
  ])("cannot read a saved game %s", (_case, change) => {
    const { storage, rewrite, text } = aStorage();
    const store = createBrowserSavedGameStore(() => storage);
    store.write(SLOT, aSavedGame());
    const before = text();
    rewrite(change);
    expect(text()).not.toBe(before);

    expect(store.read(SLOT)).toEqual({ kind: "unreadable" });
  });

  it("does not claim to keep a game it could not read back", () => {
    const { storage, text } = aStorage();
    const store = createBrowserSavedGameStore(() => storage);
    const game = aSavedGame();

    const kept = store.write(SLOT, {
      ...game,
      engine: { ...game.engine, lifeTotal: Number.NaN },
    });

    expect(kept).toBe(false);
    expect(text()).toBe("");
  });

  it("keeps no undo history and no private card note", () => {
    const { storage, text } = aStorage();
    const store = createBrowserSavedGameStore(() => storage);
    const deck = aPlayedDeck({
      cards: [aDeckCard({ notes: "Gift from Grace" })],
    });

    store.write(
      SLOT,
      gameToSave(
        aRunningGame(deck),
        { format: "commander", version: null },
        SAVED_AT
      )
    );

    expect(text()).toContain('"lifeTotal"');
    expect(text()).not.toContain('"history"');
    expect(text()).not.toContain("Gift from Grace");
  });

  it.each([
    ["blocked", () => createBrowserSavedGameStore(blocked)],
    ["missing", () => createBrowserSavedGameStore(() => null)],
  ])("holds nothing and refuses writes when storage is %s", (_case, build) => {
    const store = build();

    expect(store.read(SLOT)).toEqual({ kind: "none" });
    expect(store.write(SLOT, aSavedGame())).toBe(false);
    expect(() => store.remove(SLOT)).not.toThrow();
  });
});

function blocked(): SavedGameStorage {
  throw new DOMException("Site data is blocked", "SecurityError");
}
