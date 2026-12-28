/**
 * The browser's `SavedGameStore`: one text per account and deck in `localStorage`.
 *
 * Context: playtest, the browser adapter of the port in `saved-game.ts`. The account is part of
 * the key, so a shared browser never gives one account's game to another. Storage is reached
 * through a getter and every access is wrapped: reading `window.localStorage` throws where site
 * data is blocked, and `setItem` throws when the quota is full.
 * Not responsible for: the form of the text (`saved-game-text.ts`).
 *
 * @module playtest/browser-saved-game-store
 */

import type { SavedGameSlot, SavedGameStore } from "./saved-game";
import { readSavedGame, savedGameText } from "./saved-game-text";

/** The part of the Web Storage API the store uses. */
export type SavedGameStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem"
>;

/** What the storage keys of one account's games start with. */
function keyPrefixOf(accountId: string): string {
  return `magic-ai-builder:saved-playtest:${accountId}:`;
}

/** The storage key of a slot: the deck's, followed by the build's when it is a build's game. */
function keyOf({ accountId, deckId, buildId }: SavedGameSlot): string {
  const main = `${keyPrefixOf(accountId)}${deckId}`;
  return buildId === undefined ? main : `${main}:${buildId}`;
}

/** This browser's local storage, or null on the server. */
function browserStorage(): SavedGameStorage | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

/**
 * Creates the store over a browser storage.
 *
 * @param storage - returns the storage to use, or null where there is none; it may throw
 */
export function createBrowserSavedGameStore(
  storage: () => SavedGameStorage | null = browserStorage
): SavedGameStore {
  /** What `access` answers, or null when the storage is missing or refuses. */
  function withStorage<T>(access: (held: SavedGameStorage) => T): T | null {
    try {
      const held = storage();
      return held === null ? null : access(held);
    } catch {
      return null;
    }
  }

  return {
    read: (slot) => {
      const text = withStorage((held) => held.getItem(keyOf(slot)));
      if (text === null) return { kind: "none" };
      const game = readSavedGame(text);
      return game === null ? { kind: "unreadable" } : { kind: "game", game };
    },
    write: (slot, game) => {
      const text = savedGameText(game);
      if (text === null) return false;
      const isKept = withStorage((held) => {
        held.setItem(keyOf(slot), text);
        return true;
      });
      return isKept ?? false;
    },
    remove: (slot) => {
      withStorage((held) => held.removeItem(keyOf(slot)));
    },
  };
}

/**
 * Deletes every game this browser holds for an account, once the account
 * itself is deleted. Never throws: storage that cannot be read shows nothing.
 */
export function forgetSavedGames(accountId: string): void {
  try {
    const { localStorage } = window;
    Object.keys(localStorage)
      .filter((key) => key.startsWith(keyPrefixOf(accountId)))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Blocked storage: nothing there is readable.
  }
}
