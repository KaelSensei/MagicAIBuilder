/**
 * When undo and redo change nothing today: no move of cards to take back, or none undone since
 * the last one.
 *
 * Context: playtest, the engine's guard table; the guards of the transitions in `history.ts`,
 * composed with the other concerns' tables by `command-guards.ts`. With the bottom choice they
 * are the only moves a pending mulligan does not stop.
 * Not responsible for: putting the cards back (`history.ts`).
 *
 * @module playtest/engine/guards/history-guards
 */

import {
  guard,
  type PlaytestGuardTable,
} from "@/lib/playtest/engine/guards/shared";

/** The guards of `undo` and `redo`. */
export const HISTORY_GUARDS: PlaytestGuardTable<"undo" | "redo"> = {
  undo: [
    guard("undo", "nothing-to-undo", (state) => state.history.length === 0),
  ],
  redo: [
    guard("redo", "nothing-to-redo", (state) => state.undoneMoves.length === 0),
  ],
};
