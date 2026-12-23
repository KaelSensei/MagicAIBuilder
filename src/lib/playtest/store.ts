/**
 * The playtest session the modal shows: one Zustand store around the pure engine.
 *
 * Context: playtest. The store deals a deck into a game through `deal.ts` (one card per
 * physical copy, commanders in the command zone, CR 903.6), dispatches each player action as a
 * `PlaytestCommand` to the engine's reducer, and keeps the setup so a reset deals the same deck
 * again. It is separate from the deck store, so a game never changes the saved deck.
 *
 * `dispatch` is the one way a move reaches the engine; the named methods (`drawCard`, `tap`, …)
 * are thin wrappers around it, kept so the components do not change yet. `createPlaytestStore`
 * builds a store whose shuffles, die rolls, timestamps and copy or token ids come from the ports
 * it is given; the app uses `usePlaytestStore`, built with the production ports. Saving a game and
 * resuming it later is the part `store-saved-game.ts` adds.
 *
 * @module playtest/store
 */

import { create, type StoreApi, type UseBoundStore } from "zustand";
import type { Deck } from "@/lib/deck/types";
import type { TokenLibraryEntry } from "@/lib/deck/token-library";
import {
  defaultNewId,
  defaultPlaytestCommandDeps,
  historyNotice,
  reducePlaytest,
  type CardZone,
  type HistoryNotice,
  type PlaytestCommand,
  type PlaytestCommandDeps,
  type PlaytestDeps,
  type PlaytestEngine,
  type PlaytestTokenSpec,
} from "./engine";
import {
  buildSetup,
  dealFrom,
  type PlaytestOptions,
  type PlaytestSetup,
} from "./deal";
import {
  NO_SAVED_GAME,
  noticeAfterMove,
  savedGameActions,
  type SavedGameActions,
  type SavedGameState,
} from "./store-saved-game";
import { createBrowserSavedGameStore } from "./browser-saved-game-store";
import type { SavedGameStore } from "./saved-game";

/** The modal's start screen types its choices with this; the type lives with the deal. */
export type { PlaytestOptions } from "./deal";

/**
 * The ports a store is built with. `newId` may be left out by a test that seeds only the shuffle
 * and the clock; the store then names its copies and tokens from Web Crypto, as production does.
 * Without `savedGames`, saved games are kept in this browser, as production keeps them.
 */
export type PlaytestStoreDeps = PlaytestDeps &
  Partial<Pick<PlaytestCommandDeps, "newId">> & {
    readonly savedGames?: SavedGameStore;
  };

interface PlaytestStore extends SavedGameState, SavedGameActions {
  // State
  engine: PlaytestEngine | null;
  isActive: boolean;
  /** Retained so resetPlaytest can deal the original deck again. */
  setup: PlaytestSetup | null;
  /** What the last undo or redo did, until the next move; null when there is none to say. */
  historyNotice: HistoryNotice | null;

  // Lifecycle
  /** Deals a new session; the options hold only for this session. */
  startPlaytest: (deck: Deck, options?: PlaytestOptions) => void;
  stopPlaytest: () => void;
  resetPlaytest: () => void;

  // Moves
  /** Applies one move to the current game; nothing happens when no game is running. */
  dispatch: (command: PlaytestCommand) => void;
  drawCard: () => void;
  mulligan: () => void;
  /** Settles a pending mulligan by bottoming these hand cards, in order. */
  bottomCards: (cardIds: readonly string[]) => void;
  nextPhase: () => void;
  /** Corrects a mistaken `nextPhase`: goes back one step inside the turn. */
  previousPhase: () => void;
  nextTurn: () => void;
  damage: (amount: number, description?: string) => void;
  heal: (amount: number) => void;
  tap: (cardId: string) => void;
  untapAll: () => void;
  moveToZone: (cardId: string, from: CardZone, to: CardZone) => void;
  addCounter: (cardId: string, amount: number) => void;
  createCardCopy: (cardId: string) => void;
  /** Creates one of the deck's tokens, called by its `label` when it has one. */
  createToken: (
    token: TokenLibraryEntry & Pick<PlaytestTokenSpec, "label">
  ) => void;
  rollDie: (sides: number) => void;
  addLogEntry: (description: string) => void;
  recordMana: (amount: number) => void;
  editLogEntry: (entryId: number, description: string) => void;
  removeLogEntry: (entryId: number) => void;
  /** Takes back the last move of cards; what the player noted since stays. */
  undo: () => void;
  /** Restores the move of cards the last undo took back. */
  redo: () => void;
}

/** What a command that changed `engine` says of the undo or the redo it is; null for a move. */
const noticeOf = (
  engine: PlaytestEngine,
  { type }: PlaytestCommand
): HistoryNotice | null =>
  type === "undo" || type === "redo" ? historyNotice(engine, type) : null;

/** The state between two games. */
const NO_GAME = {
  engine: null,
  isActive: false,
  setup: null,
  historyNotice: null,
  ...NO_SAVED_GAME,
} as const;

/**
 * Creates a playtest store whose games take their randomness, time and ids from `deps`: the
 * deal and mulligan shuffles, die rolls, the life and undo timestamps, and the ids of the copies
 * and tokens the player creates.
 *
 * A test builds its own store with a seeded source to replay a session exactly; each call
 * returns an independent store.
 */
export const createPlaytestStore = (
  deps: PlaytestStoreDeps = defaultPlaytestCommandDeps
): UseBoundStore<StoreApi<PlaytestStore>> => {
  const commandDeps: PlaytestCommandDeps = {
    ...deps,
    newId: deps.newId ?? defaultNewId,
  };

  const savedGames = deps.savedGames ?? createBrowserSavedGameStore();

  return create<PlaytestStore>((set, get) => ({
    ...NO_GAME,
    ...savedGameActions({ set, get, clock: deps.clock, savedGames }),

    startPlaytest: (deck: Deck, options: PlaytestOptions = {}) => {
      const setup = buildSetup(deck, options);
      const engine = dealFrom(setup, deps);
      set({ ...NO_GAME, engine, isActive: true, setup });
    },

    stopPlaytest: () => set(NO_GAME),

    resetPlaytest: () => {
      set((state) => {
        // Deal the original deck again. Rebuilding it by concatenating the live
        // zones dropped nothing but carried battlefield state (tapped, counters)
        // back into the library and lost the commander/partner distinction.
        //
        // `engine` is checked too: once a playtest is stopped, resetting must not
        // resurrect it from the retained setup.
        if (!state.setup || !state.engine) return state;

        // The new deal is of the same deck (`resumed`), but it is not the game that was saved.
        return {
          ...NO_GAME,
          engine: dealFrom(state.setup, deps),
          isActive: true,
          setup: state.setup,
          resumed: state.resumed,
        };
      });
    },

    dispatch: (command) => {
      set((state) => {
        if (!state.engine) return state;
        const engine = reducePlaytest(state.engine, command, commandDeps);
        // A move that does not apply returns the same game: what was said still stands.
        if (engine === state.engine) return state;

        return {
          engine,
          historyNotice: noticeOf(state.engine, command),
          saveNotice: noticeAfterMove(state),
        };
      });
    },

    drawCard: () => get().dispatch({ type: "draw" }),
    mulligan: () => get().dispatch({ type: "mulligan" }),
    bottomCards: (cardIds) => get().dispatch({ type: "bottomCards", cardIds }),
    nextPhase: () => get().dispatch({ type: "nextPhase" }),
    previousPhase: () => get().dispatch({ type: "previousPhase" }),
    nextTurn: () => get().dispatch({ type: "nextTurn" }),
    damage: (amount, description) =>
      get().dispatch({ type: "damage", amount, description }),
    heal: (amount) => get().dispatch({ type: "heal", amount }),
    tap: (cardId) => get().dispatch({ type: "tap", cardId }),
    untapAll: () => get().dispatch({ type: "untapAll" }),
    moveToZone: (cardId, from, to) =>
      get().dispatch({ type: "moveToZone", cardId, from, to }),
    addCounter: (cardId, amount) =>
      get().dispatch({ type: "addCounter", cardId, amount }),
    createCardCopy: (cardId) =>
      get().dispatch({ type: "createCardCopy", cardId }),
    createToken: (token) => get().dispatch({ type: "createToken", token }),
    rollDie: (sides) => get().dispatch({ type: "rollDie", sides }),
    addLogEntry: (description) =>
      get().dispatch({ type: "addLogEntry", description }),
    recordMana: (amount) => get().dispatch({ type: "recordMana", amount }),
    editLogEntry: (entryId, description) =>
      get().dispatch({ type: "editLogEntry", entryId, description }),
    removeLogEntry: (entryId) =>
      get().dispatch({ type: "removeLogEntry", entryId }),
    undo: () => get().dispatch({ type: "undo" }),
    redo: () => get().dispatch({ type: "redo" }),
  }));
};

/** The app's playtest store: Web Crypto shuffles, dice and ids, and the system clock. */
export const usePlaytestStore = createPlaytestStore();
