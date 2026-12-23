/**
 * The editable action log: the notes the player adds, edits and removes by hand, and the mana
 * they record.
 *
 * Context: playtest, the engine. `PlaytestActionLog.tsx` calls these through the store. The
 * lines the other transitions write (draws, moves, life) are written by `history.ts` and only
 * edited or removed here.
 * Not responsible for: the log's export (`action-log-export.ts`) or the evidence read from it
 * (`draw-progress-evidence.ts`).
 *
 * @module playtest/engine/action-log
 */

import { logNote } from "./history";
import { isChoosingBottom } from "./mulligan";
import type { PlaytestEngine, PlaytestLogMessage } from "./types";

// ─── Editable action log ─────────────────────────────────────────────────
/**
 * Adds a free-text note to the log, stamped with the current turn and step.
 *
 * The note is trimmed; an empty or blank note changes nothing. Returns the same state while a
 * bottom choice is pending.
 */
export function applyAddActionLogEntry(
  state: PlaytestEngine,
  description: string
): PlaytestEngine {
  if (isChoosingBottom(state)) return state;
  const normalized = description.trim();
  if (normalized === "") return state;
  return logNote(state, {
    patch: {},
    message: noteMessage(normalized),
  });
}

/**
 * The message of a line the player wrote: a note, or a line they rewrote. Its text is theirs and
 * is shown as typed in every locale.
 *
 * @param text - the player's text, already trimmed
 */
export function noteMessage(text: string): PlaytestLogMessage {
  return { key: "note", params: { text } };
}

/**
 * Logs mana the player produced, as a `kind: "mana"` line with the amount as evidence.
 *
 * Accepts an integer `amount` in `[1, 100]`; anything else changes nothing. Returns the same
 * state while a bottom choice is pending.
 */
export function applyRecordMana(
  state: PlaytestEngine,
  amount: number
): PlaytestEngine {
  if (isChoosingBottom(state)) return state;
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) return state;
  return logNote(state, {
    patch: {},
    message: { key: "producedMana", params: { amount } },
    evidence: { kind: "mana", amount },
  });
}

/**
 * Rewrites the text of one log line; the line becomes a note holding the player's text.
 *
 * The edited line loses its `kind` and amounts: once the player has changed what it says, it
 * no longer counts as a draw, mana, life or counter evidence. The edit writes no log line of its
 * own, and undo passes over it. The text is trimmed; an empty text or an unknown `entryId`
 * changes nothing. Returns the same state while a bottom choice is pending.
 */
export function applyEditActionLogEntry(
  state: PlaytestEngine,
  entryId: number,
  description: string
): PlaytestEngine {
  if (isChoosingBottom(state)) return state;
  const normalized = description.trim();
  const exists = state.actionLog.some((entry) => entry.id === entryId);
  if (!exists || normalized === "") return state;
  return {
    ...state,
    actionLog: state.actionLog.map((entry) => {
      if (entry.id !== entryId) return entry;
      return {
        ...entry,
        message: noteMessage(normalized),
        kind: undefined,
        amount: undefined,
        lifeDelta: undefined,
        counterDelta: undefined,
      };
    }),
  };
}

/**
 * Removes one log line. Writes no log line of its own, and undo passes over it; an unknown
 * `entryId` changes nothing. Returns the same state while a bottom choice is pending.
 */
export function applyRemoveActionLogEntry(
  state: PlaytestEngine,
  entryId: number
): PlaytestEngine {
  if (isChoosingBottom(state)) return state;
  if (!state.actionLog.some((entry) => entry.id === entryId)) return state;
  return {
    ...state,
    actionLog: state.actionLog.filter((entry) => entry.id !== entryId),
  };
}
