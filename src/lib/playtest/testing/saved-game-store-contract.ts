/**
 * The shared contract of the `SavedGameStore` port (ADR 0005): the same cases run against the
 * in-memory fake and the browser's store. Callers: `in-memory-saved-game-store.test.ts` and
 * `browser-saved-game-store.test.ts`.
 *
 * What it leaves to the browser store's own suite: damaged text, other versions of the form, and
 * a storage that throws on reading.
 *
 * @module playtest/testing/saved-game-store-contract
 */
import { expect } from "vitest";
import type { SavedGameStore } from "@/lib/playtest/saved-game";
import { aSavedGame } from "./saved-game-samples";

/** A store that holds no game, and the way to make it refuse writes. */
export interface SavedGameStoreHarness {
  readonly store: SavedGameStore;
  readonly refuseWrites: () => void;
}

/** One promise of the port: a sentence, and the check that proves it on a fresh harness. */
export interface SavedGameStoreContractCase {
  readonly name: string;
  readonly run: (harness: SavedGameStoreHarness) => void;
}

const SLOT = { accountId: "ada", deckId: "deck-1" };
const NONE = { kind: "none" };

/** Every promise of `SavedGameStore`. */
export const SAVED_GAME_STORE_CONTRACT_CASES: readonly SavedGameStoreContractCase[] =
  [
    {
      name: "holds no game before one is saved",
      run: ({ store }) => {
        expect(store.read(SLOT)).toEqual(NONE);
      },
    },
    {
      name: "gives a saved game back whole",
      run: ({ store }) => {
        const game = aSavedGame({
          version: { snapshotId: "snap-1", name: "v1 budget" },
        });

        expect(store.write(SLOT, game)).toBe(true);

        expect(store.read(SLOT)).toEqual({ kind: "game", game });
      },
    },
    {
      name: "never gives one account's game to another",
      run: ({ store }) => {
        store.write(SLOT, aSavedGame());

        expect(store.read({ ...SLOT, accountId: "grace" })).toEqual(NONE);
      },
    },
    {
      name: "keeps the games of two decks apart",
      run: ({ store }) => {
        store.write(SLOT, aSavedGame());

        expect(store.read({ ...SLOT, deckId: "deck-2" })).toEqual(NONE);
      },
    },
    {
      name: "keeps the game of each build apart from the main build's (I-55 7.6)",
      run: ({ store }) => {
        const main = aSavedGame({ savedAt: 1 });
        const table = aSavedGame({ savedAt: 2 });
        const tableSlot = { ...SLOT, buildId: "table" };
        store.write(SLOT, main);

        expect(store.read(tableSlot)).toEqual(NONE);
        store.write(tableSlot, table);

        expect(store.read(SLOT)).toEqual({ kind: "game", game: main });
        expect(store.read(tableSlot)).toEqual({ kind: "game", game: table });
        expect(store.read({ ...SLOT, buildId: "budget" })).toEqual(NONE);
      },
    },
    {
      name: "keeps one game per deck, the last one saved",
      run: ({ store }) => {
        const last = aSavedGame({ savedAt: 2 });
        store.write(SLOT, aSavedGame({ savedAt: 1 }));
        store.write(SLOT, last);

        expect(store.read(SLOT)).toEqual({ kind: "game", game: last });
      },
    },
    {
      name: "removes the game of one deck and no other",
      run: ({ store }) => {
        const other = { ...SLOT, deckId: "deck-2" };
        store.write(SLOT, aSavedGame());
        store.write(other, aSavedGame());

        store.remove(SLOT);

        expect(store.read(SLOT)).toEqual(NONE);
        expect(store.read(other)).toEqual({ kind: "game", game: aSavedGame() });
      },
    },
    {
      name: "says when a game cannot be kept, and still holds the one before",
      run: ({ store, refuseWrites }) => {
        const kept = aSavedGame({ savedAt: 1 });
        store.write(SLOT, kept);
        refuseWrites();

        expect(store.write(SLOT, aSavedGame({ savedAt: 2 }))).toBe(false);

        expect(store.read(SLOT)).toEqual({ kind: "game", game: kept });
      },
    },
  ];
