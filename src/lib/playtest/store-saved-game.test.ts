/**
 * Saving a running game and resuming it, through the playtest store and the in-memory fake of
 * the saved games (I-07, AC-07-148).
 */
import { describe, expect, it } from "vitest";
import { seededRandom } from "@/test/seeded-random";
import type { PlayedDeck } from "./saved-game";
import { createPlaytestStore } from "./store";
import { inMemorySavedGameStore } from "./testing/in-memory-saved-game-store";
import {
  aPlayedDeck,
  aSavedGame,
  SAVED_AT,
} from "./testing/saved-game-samples";

const SLOT = { accountId: "ada", deckId: "deck-1" };
const CURRENT_DECK: PlayedDeck = { format: "commander", version: null };

/** A store that keeps its games in memory, and those games. */
function aStore() {
  const savedGames = inMemorySavedGameStore();
  const store = createPlaytestStore({
    random: seededRandom(3),
    clock: { now: () => SAVED_AT },
    savedGames,
  });
  return { store, savedGames };
}

/** A store on turn 2 of a game of `aPlayedDeck`. */
function aStoreInGame() {
  const held = aStore();
  held.store.getState().startPlaytest(aPlayedDeck());
  held.store.getState().nextTurn();
  return held;
}

/** The game kept in the slot, which must be there. */
function keptGame({ store }: ReturnType<typeof aStore>) {
  const read = store.getState().findSavedGame(SLOT);
  if (read.kind !== "game") throw new Error(`no game: ${read.kind}`);
  return read.game;
}

describe("saving a playtest", () => {
  it("keeps the game as it stands, with the deck it was dealt from and the time", () => {
    const held = aStoreInGame();
    const version = { snapshotId: "snap-1", name: "v1 budget" };

    held.store.getState().saveGame(SLOT, { format: "commander", version });

    const { engine, setup, saveNotice } = held.store.getState();
    if (engine === null) throw new Error("the test expected a game");
    const { history: _history, undoneMoves: _undoneMoves, ...kept } = engine;
    expect(keptGame(held)).toEqual({
      savedAt: SAVED_AT,
      format: "commander",
      version,
      setup,
      engine: kept,
    });
    expect(saveNotice).toBe("saved");
  });

  it("leaves the running game and its undo as they were", () => {
    const { store } = aStoreInGame();
    const before = store.getState().engine;

    store.getState().saveGame(SLOT, CURRENT_DECK);

    expect(store.getState().engine).toBe(before);
  });

  it("says a refused save failed until one succeeds, and keeps the game running", () => {
    const { store, savedGames } = aStoreInGame();
    savedGames.refuseWrites();
    const before = store.getState().engine;

    store.getState().saveGame(SLOT, CURRENT_DECK);

    expect(store.getState().saveNotice).toBe("failed");
    expect(store.getState().engine).toBe(before);
    store.getState().drawCard();
    expect(store.getState().saveNotice).toBe("failed");
  });

  it("saves nothing when no game is running", () => {
    const { store } = aStore();

    store.getState().saveGame(SLOT, CURRENT_DECK);

    expect(store.getState().findSavedGame(SLOT)).toEqual({ kind: "none" });
    expect(store.getState().saveNotice).toBeNull();
  });

  it("says it no more once the game has moved on", () => {
    const { store } = aStoreInGame();
    store.getState().saveGame(SLOT, CURRENT_DECK);
    expect(store.getState().saveNotice).toBe("saved");

    store.getState().drawCard();

    expect(store.getState().saveNotice).toBeNull();
  });

  it("takes the place of what the last undo said", () => {
    const { store } = aStoreInGame();
    store.getState().undo();
    expect(store.getState().historyNotice).not.toBeNull();

    store.getState().saveGame(SLOT, CURRENT_DECK);

    expect(store.getState().historyNotice).toBeNull();
  });
});

describe("resuming a saved playtest", () => {
  it("brings the game back with nothing to undo or redo", () => {
    const { store } = aStore();
    const game = aSavedGame({ format: "brawl" });

    store.getState().resumeGame(game);

    const { engine, setup, isActive, resumed, saveNotice } = store.getState();
    expect(engine).toEqual({
      ...game.engine,
      history: [],
      undoneMoves: [],
    });
    expect(setup).toEqual(game.setup);
    expect(isActive).toBe(true);
    expect(resumed).toEqual({ format: "brawl", version: null });
    expect(saveNotice).toBe("resumed");
    store.getState().undo();
    store.getState().redo();
    expect(store.getState().engine).toBe(engine);
  });

  it("keeps no trace of a move undone before the save", () => {
    const held = aStoreInGame();
    held.store.getState().undo();

    held.store.getState().saveGame(SLOT, CURRENT_DECK);

    expect(keptGame(held).engine).not.toHaveProperty("undoneMoves");
    held.store.getState().resumeGame(keptGame(held));
    const resumed = held.store.getState().engine;
    held.store.getState().redo();
    expect(held.store.getState().engine).toBe(resumed);
  });

  it("undoes the moves made since", () => {
    const { store } = aStore();
    store.getState().resumeGame(aSavedGame());
    const resumedAt = store.getState().engine;

    store.getState().drawCard();
    expect(store.getState().engine?.hand).not.toEqual(resumedAt?.hand);
    store.getState().undo();

    expect(store.getState().engine?.hand).toEqual(resumedAt?.hand);
    expect(store.getState().engine?.library).toEqual(resumedAt?.library);
  });

  it("deals the same cards again on a restart, still as the deck it was dealt from", () => {
    const { store } = aStore();
    const version = { snapshotId: "snap-1", name: "v1 budget" };
    store.getState().resumeGame(aSavedGame({ version }));

    store.getState().resetPlaytest();

    const { engine, resumed, saveNotice } = store.getState();
    expect(engine?.turn).toBe(1);
    expect(engine?.commandZone.map(({ id }) => id)).toEqual(["cmd"]);
    expect(engine?.hand).toHaveLength(7);
    expect(engine?.library).toHaveLength(13);
    expect(resumed?.version).toEqual(version);
    expect(saveNotice).toBeNull();
  });

  it("is over once the playtest stops, and a new game is of the current deck", () => {
    const { store } = aStore();
    store.getState().resumeGame(aSavedGame());

    store.getState().stopPlaytest();
    expect(store.getState()).toMatchObject({
      engine: null,
      resumed: null,
      saveNotice: null,
    });

    store.getState().resumeGame(aSavedGame());
    store.getState().startPlaytest(aPlayedDeck());
    expect(store.getState()).toMatchObject({ resumed: null, saveNotice: null });
  });
});

describe("forgetting a saved playtest once its result is recorded", () => {
  it("forgets the game that was saved, then finished", () => {
    const { store } = aStoreInGame();
    store.getState().saveGame(SLOT, CURRENT_DECK);
    expect(store.getState().findSavedGame(SLOT).kind).toBe("game");
    store.getState().drawCard();

    store.getState().forgetFinishedGame(SLOT);

    expect(store.getState().findSavedGame(SLOT)).toEqual({ kind: "none" });
  });

  it("forgets the game that was resumed, then finished", () => {
    const { store, savedGames } = aStore();
    savedGames.write(SLOT, aSavedGame());
    store.getState().resumeGame(aSavedGame());

    store.getState().forgetFinishedGame(SLOT);

    expect(store.getState().findSavedGame(SLOT)).toEqual({ kind: "none" });
  });

  it.each([
    [
      "started beside it",
      (store: ReturnType<typeof aStore>["store"]) =>
        store.getState().startPlaytest(aPlayedDeck()),
    ],
    [
      "dealt again from it",
      (store: ReturnType<typeof aStore>["store"]) => {
        store.getState().resumeGame(aSavedGame());
        store.getState().resetPlaytest();
      },
    ],
  ])("keeps a saved game when the one finished was %s", (_case, play) => {
    const { store, savedGames } = aStore();
    savedGames.write(SLOT, aSavedGame());
    play(store);

    store.getState().forgetFinishedGame(SLOT);

    expect(store.getState().findSavedGame(SLOT).kind).toBe("game");
  });
});
