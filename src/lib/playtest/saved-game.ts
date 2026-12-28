/**
 * A playtest the player saved to resume later (I-07, AC-07-148): what is kept of the game, and
 * the port it is kept behind.
 *
 * Context: playtest, pure. Saving is the player's own act: closing the playtest without it still
 * ends the game. One game is kept per deck, or per build of it, and per account, in one browser. The moves to undo and
 * to redo are left out, because each holds every zone twice (`engine/history.ts`); undo starts
 * again from the resumed state.
 * Not responsible for: how a game is written down and checked (`saved-game-text.ts`), where
 * (`browser-saved-game-store.ts`), or the running game (`store.ts`).
 *
 * @module playtest/saved-game
 */

import type { DeckFormat } from "@/lib/deck/formats";
import type { PlaytestSetup } from "./deal";
import type { PlaytestEngine } from "./engine";

/** The saved version of a deck a playtest plays instead of the current deck. */
export interface PlayedVersion {
  /** The snapshot a recorded run is filed under. */
  readonly snapshotId: string;
  /** The name the player gave the snapshot. */
  readonly name: string;
}

/**
 * What a game was dealt from, beyond its cards. Kept with the game, because the deck may have
 * another format, or be opened as another version, when the game is resumed.
 */
export interface PlayedDeck {
  readonly format: DeckFormat;
  /** Null for the current deck. */
  readonly version: PlayedVersion | null;
}

/** The state of a game without the moves to undo and to redo. */
export type SavedEngine = Omit<PlaytestEngine, "history" | "undoneMoves">;

/** A game as it is kept. */
export interface SavedGame extends PlayedDeck {
  /** When the player saved it, in epoch milliseconds. */
  readonly savedAt: number;
  /** The deal, so that restarting a resumed game deals the same cards. */
  readonly setup: PlaytestSetup;
  readonly engine: SavedEngine;
}

/** Whose game, on which deck: the place one game is kept in. */
export interface SavedGameSlot {
  readonly accountId: string;
  readonly deckId: string;
  /** The build of the deck, which has a game of its own (I-55 7.6); left out for the main build. */
  readonly buildId?: string;
}

/**
 * What a slot holds. `unreadable` is a game this version of the app cannot open: it is damaged,
 * or another version of the app wrote it.
 */
export type SavedGameRead =
  | { readonly kind: "none" }
  | { readonly kind: "game"; readonly game: SavedGame }
  | { readonly kind: "unreadable" };

/** Where saved games are kept. No method throws: a browser may refuse its storage at any time. */
export interface SavedGameStore {
  /** The game kept in `slot`; `none` also when the storage is refused. */
  readonly read: (slot: SavedGameSlot) => SavedGameRead;
  /**
   * Keeps `game` in `slot`, in place of the one there.
   *
   * @returns false when it could not be kept; the slot then still holds what it held
   */
  readonly write: (slot: SavedGameSlot, game: SavedGame) => boolean;
  /** Empties `slot`. */
  readonly remove: (slot: SavedGameSlot) => void;
}

/** A running game, as the playtest store holds it. */
interface RunningGame {
  readonly setup: PlaytestSetup;
  readonly engine: PlaytestEngine;
}

/**
 * The part of a running game that is kept.
 *
 * @param running - the game and the setup it was dealt from
 * @param played - the format and the version it was dealt from
 * @param savedAt - now, in epoch milliseconds
 */
export function gameToSave(
  running: RunningGame,
  played: PlayedDeck,
  savedAt: number
): SavedGame {
  const {
    history: _history,
    undoneMoves: _undoneMoves,
    ...engine
  } = running.engine;
  return {
    savedAt,
    format: played.format,
    version: played.version,
    setup: running.setup,
    engine,
  };
}

/** The state a saved game resumes from: as it was saved, with nothing to undo or redo yet. */
export function resumedEngine(game: SavedGame): PlaytestEngine {
  return { ...game.engine, history: [], undoneMoves: [] };
}
