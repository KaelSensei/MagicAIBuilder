/**
 * The in-memory fake of `SavedGameStore`, for the tests of what plays on it. It keeps the
 * promises of `SAVED_GAME_STORE_CONTRACT_CASES`, as the browser's own store does.
 *
 * @module playtest/testing/in-memory-saved-game-store
 */
import type {
  SavedGame,
  SavedGameSlot,
  SavedGameStore,
} from "@/lib/playtest/saved-game";

/** The fake, and the switch that makes it refuse like a full or blocked storage. */
export interface InMemorySavedGameStore extends SavedGameStore {
  /** From now on, every write is refused. */
  readonly refuseWrites: () => void;
}

/** @returns a store that holds no game and accepts writes */
export function inMemorySavedGameStore(): InMemorySavedGameStore {
  const games = new Map<string, SavedGame>();
  let accepts = true;
  const keyOf = ({ accountId, deckId, buildId }: SavedGameSlot) =>
    JSON.stringify([accountId, deckId, buildId]);

  return {
    read: (slot) => {
      const game = games.get(keyOf(slot));
      return game === undefined ? { kind: "none" } : { kind: "game", game };
    },
    write: (slot, game) => {
      if (accepts) games.set(keyOf(slot), game);
      return accepts;
    },
    remove: (slot) => {
      games.delete(keyOf(slot));
    },
    refuseWrites: () => {
      accepts = false;
    },
  };
}
