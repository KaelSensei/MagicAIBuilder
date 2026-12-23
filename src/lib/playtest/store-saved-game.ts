/**
 * The part of the playtest store that saves the running game and resumes a saved one (I-07,
 * AC-07-148).
 *
 * Context: playtest. `store.ts` spreads these actions into its store and clears `NO_SAVED_GAME`
 * with the rest of a game. A refused save changes nothing but the notice, so the running game is
 * never at risk.
 * Not responsible for: what is kept of a game (`saved-game.ts`), where (`SavedGameStore`), or the
 * words the player reads (`components/playtest/SaveGame.tsx`).
 *
 * @module playtest/store-saved-game
 */

import type { PlaytestSetup } from "./deal";
import type { Clock, HistoryNotice, PlaytestEngine } from "./engine";
import {
  gameToSave,
  resumedEngine,
  type PlayedDeck,
  type SavedGame,
  type SavedGameRead,
  type SavedGameSlot,
  type SavedGameStore,
} from "./saved-game";

/** What the player is told about the saved game: it was kept, it could not be, or it is back. */
export type SaveNotice = "saved" | "failed" | "resumed";

/** What the store knows of the saved game beside the running one. */
export interface SavedGameState {
  /** What the resumed game was dealt from; null for a game dealt in this playtest. */
  readonly resumed: PlayedDeck | null;
  /** Until the next move, or for `failed` until a save succeeds; null when there is none. */
  readonly saveNotice: SaveNotice | null;
  /** Whether the running game is the one kept: it was saved, or resumed, and not dealt again. */
  readonly isKept: boolean;
}

/** What the player does with a saved game. */
export interface SavedGameActions {
  /** The game kept in the slot, if any. */
  readonly findSavedGame: (slot: SavedGameSlot) => SavedGameRead;
  /** Keeps the running game in the slot, in place of the one there; `saveNotice` says how it went. */
  readonly saveGame: (slot: SavedGameSlot, played: PlayedDeck) => void;
  /** Puts a saved game on the board. It stays kept until it is finished or replaced. */
  readonly resumeGame: (game: SavedGame) => void;
  /**
   * Empties the slot if the running game is the one kept there. Called once its result is
   * recorded: resumed again, the same game could be counted twice in the deck's win rate.
   */
  readonly forgetFinishedGame: (slot: SavedGameSlot) => void;
}

/** No game was saved or resumed: the state of a new game, and between two games. */
export const NO_SAVED_GAME: SavedGameState = {
  resumed: null,
  saveNotice: null,
  isKept: false,
};

/** The fields of the playtest store the actions read and change. */
interface GameState extends SavedGameState {
  readonly engine: PlaytestEngine | null;
  readonly isActive: boolean;
  readonly setup: PlaytestSetup | null;
  readonly historyNotice: HistoryNotice | null;
}

/** The store and the ports the actions work on. */
interface SavedGameActionsDeps {
  readonly set: (change: Partial<GameState>) => void;
  readonly get: () => GameState;
  readonly clock: Clock;
  readonly savedGames: SavedGameStore;
}

/**
 * What is still to be said once the player has made a move: a save that failed stays on screen,
 * since the game is still not kept.
 */
export function noticeAfterMove({
  saveNotice,
}: Pick<SavedGameState, "saveNotice">): SaveNotice | null {
  return saveNotice === "failed" ? saveNotice : null;
}

/** Creates the actions over a store. */
export function savedGameActions({
  set,
  get,
  clock,
  savedGames,
}: SavedGameActionsDeps): SavedGameActions {
  return {
    findSavedGame: savedGames.read,

    saveGame: (slot, played) => {
      const { engine, setup, isKept } = get();
      if (engine === null || setup === null) return;
      const game = gameToSave({ engine, setup }, played, clock.now());
      const saved = savedGames.write(slot, game);
      set({
        saveNotice: saved ? "saved" : "failed",
        isKept: saved || isKept,
        historyNotice: null,
      });
    },

    resumeGame: (game) =>
      set({
        engine: resumedEngine(game),
        isActive: true,
        setup: game.setup,
        historyNotice: null,
        resumed: { format: game.format, version: game.version },
        saveNotice: "resumed",
        isKept: true,
      }),

    forgetFinishedGame: (slot) => {
      if (get().isKept) savedGames.remove(slot);
    },
  };
}
