/**
 * A game as the player sees it, for a test that compares the board before a move with the board
 * after its undo: without the moves it can undo and redo, or the id its next log line takes, which
 * an undo never gives back.
 *
 * @module playtest/testing/game-without-moves
 */
import type { PlaytestEngine } from "@/lib/playtest/engine";

/** The zones, the notes and the log of `state`. */
export function gameWithoutMoves(
  state: PlaytestEngine
): Omit<PlaytestEngine, "history" | "undoneMoves" | "nextActionId"> {
  const {
    history: _history,
    undoneMoves: _undoneMoves,
    nextActionId: _nextActionId,
    ...game
  } = state;
  return game;
}
