/**
 * The player's corrections: the commands that fix a note made by mistake, since undo takes back
 * moves of cards only (`history.ts`).
 *
 * Context: playtest, the engine. No game event does any of these: each log line says it is a
 * correction. `commands.ts` counts them among the player's commands and hands them over here.
 * Not responsible for: the two corrections that need the rest of their own module, the tally's
 * (`commander-damage.ts`) and the step's (`turn.ts`). Life, player counters, the monarch, the
 * initiative and a tap need no command of their own: the one that sets them sets them back.
 *
 * @module playtest/engine/corrections
 */

import {
  applyCorrectCommanderDamage,
  type CommanderDamageHit,
} from "./commander-damage";
import {
  hasCitysBlessing,
  hasNoRingTemptation,
  isNeitherDayNorNight,
} from "./designations";
import { logNote } from "./history";
import { isChoosingBottom } from "./mulligan";
import { applyPreviousPhase } from "./turn";
import type { PlaytestEngine } from "./types";

// ─── Commands ─────────────────────────────────────────────────────────────
/** One correction, with what it needs. */
export type PlaytestCorrection =
  /** Take a wrong amount off a commander's total against one opponent. */
  | ({ readonly type: "correctCommanderDamage" } & CommanderDamageHit)
  /** Remove one of the Ring's temptations. */
  | { readonly type: "removeRingTemptation" }
  /** Take the city's blessing off; in a game a player keeps it (CR 702.131a). */
  | { readonly type: "removeCitysBlessing" }
  /** Neither day nor night again; in a game the two only swap (CR 732.1a). */
  | { readonly type: "clearDayNight" }
  /** Go back one step inside the turn; only the marker moves. */
  | { readonly type: "previousPhase" };

/** Every correction, by its name; the compiler refuses a missing one. */
const CORRECTIONS: Readonly<Record<PlaytestCorrection["type"], true>> = {
  correctCommanderDamage: true,
  removeRingTemptation: true,
  removeCitysBlessing: true,
  clearDayNight: true,
  previousPhase: true,
};

/** True for a command that corrects a note, which `applyCorrection` applies. */
export function isCorrection<T extends { readonly type: string }>(
  command: T | PlaytestCorrection
): command is PlaytestCorrection {
  return Object.hasOwn(CORRECTIONS, command.type);
}

/** Applies one correction, or returns the same state when there is nothing to correct. */
export function applyCorrection(
  state: PlaytestEngine,
  correction: PlaytestCorrection
): PlaytestEngine {
  switch (correction.type) {
    case "correctCommanderDamage":
      return applyCorrectCommanderDamage(state, correction);
    case "removeRingTemptation":
      return applyRemoveRingTemptation(state);
    case "removeCitysBlessing":
      return applyRemoveCitysBlessing(state);
    case "clearDayNight":
      return applyClearDayNight(state);
    case "previousPhase":
      return applyPreviousPhase(state);
    default: {
      const exhaustive: never = correction;
      return exhaustive;
    }
  }
}

// ─── Designations ─────────────────────────────────────────────────────────
/**
 * Removes one of the Ring's temptations the player counted by mistake, with one log line that says
 * it is a correction.
 *
 * Returns the same state while a bottom choice is pending (CR 103.5) and when the count is zero.
 */
export function applyRemoveRingTemptation(
  state: PlaytestEngine
): PlaytestEngine {
  if (isChoosingBottom(state) || hasNoRingTemptation(state)) return state;
  const ringTemptations = state.designations.ringTemptations - 1;

  return logNote(state, {
    patch: { designations: { ...state.designations, ringTemptations } },
    message: {
      key: "ringTemptationRemoved",
      params: { total: ringTemptations },
    },
  });
}

/**
 * Takes off the city's blessing the player set by mistake, with one log line that says it is a
 * correction. In a game a player keeps it (CR 702.131a).
 *
 * Returns the same state while a bottom choice is pending (CR 103.5) and when the player does not
 * have it.
 */
export function applyRemoveCitysBlessing(
  state: PlaytestEngine
): PlaytestEngine {
  if (isChoosingBottom(state) || !hasCitysBlessing(state)) return state;

  return logNote(state, {
    patch: { designations: { ...state.designations, citysBlessing: false } },
    message: { key: "citysBlessingRemoved" },
  });
}

/**
 * Goes back to neither day nor night after the player set one by mistake, with one log line that
 * says it is a correction. In a game day and night only swap (CR 732.1, 732.1a).
 *
 * Returns the same state while a bottom choice is pending (CR 103.5) and when it already is
 * neither.
 */
export function applyClearDayNight(state: PlaytestEngine): PlaytestEngine {
  if (isChoosingBottom(state) || isNeitherDayNorNight(state)) return state;

  return logNote(state, {
    patch: { designations: { ...state.designations, dayNight: "neither" } },
    message: { key: "dayNightCleared" },
  });
}
