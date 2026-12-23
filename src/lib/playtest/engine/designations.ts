/**
 * The designations and player counters the player sets by hand while goldfishing: poison, energy
 * and experience counters, the monarch, the initiative, the Ring's temptations, day and night,
 * and the city's blessing.
 *
 * Context: playtest, the engine. `DesignationsPanel.tsx` reads `designations` and sends one
 * command per tap through the store's `dispatch`; each change is one log line, and undo
 * leaves it (`history.ts`). The player sets every value; the engine never infers one from Oracle
 * text.
 * A value set by mistake is corrected by the player too (`corrections.ts`).
 * Rules (MagicCompRules-20261106.txt): a counter is a marker placed on a player (CR 122.1); ten
 * or more poison counters lose the game (CR 104.3d, 122.1f), a state-based action (CR 704.5c);
 * one energy counter is the {E} symbol (CR 107.14). The loss is read from the count, never
 * stored, as `hasLostOnLife` reads the life total.
 * Not responsible for: the life total or the commander-damage tally (`life.ts`,
 * `commander-damage.ts`): a change here touches neither, nor the life history. Two-Headed
 * Giant's shared poison (CR 704.6b), opponents' counters and rad counters are out of scope.
 *
 * @module playtest/engine/designations
 */

import { logNote } from "./history";
import { isChoosingBottom } from "./mulligan";
import type {
  DayNight,
  DayOrNight,
  PlayerCounterKind,
  PlayerDesignations,
  PlaytestEngine,
  PlaytestLogMessage,
  ToggledDesignation,
} from "./types";

// ─── Constants ────────────────────────────────────────────────────────────
/** CR 104.3d, 704.5c: ten or more poison counters lose the game. */
export const POISON_TO_LOSE = 10;

/**
 * Where every game starts: no counters, no designation, and neither day nor night (CR 732.1:
 * "The game starts with neither designation"; CR 726.1, 727.1: no monarch and no initiative
 * until an effect says so).
 */
export const NO_DESIGNATIONS: PlayerDesignations = {
  poison: 0,
  energy: 0,
  experience: 0,
  ringTemptations: 0,
  monarch: false,
  initiative: false,
  dayNight: "neither",
  citysBlessing: false,
};

// ─── Types ────────────────────────────────────────────────────────────────
/** Counters put on (`amount` above zero) or taken off (below zero) the player. */
export interface PlayerCounterChange {
  readonly counter: PlayerCounterKind;
  readonly amount: number;
}

// ─── Policies ─────────────────────────────────────────────────────────────
/**
 * True for a change the engine refuses: zero, a fraction, or one that would leave fewer than
 * zero counters. A player cannot have a negative number of counters (CR 122.1: a counter is a
 * marker, so there is nothing below none). Pure; the transition, the guard table and the panel's
 * disabled buttons share it so they cannot disagree.
 */
export function refusesCounterChange(
  state: Pick<PlaytestEngine, "designations">,
  change: PlayerCounterChange
): boolean {
  return (
    !Number.isInteger(change.amount) ||
    change.amount === 0 ||
    state.designations[change.counter] + change.amount < 0
  );
}

/** True once the player has the city's blessing, which they keep for the game (CR 702.131a). */
export function hasCitysBlessing(
  state: Pick<PlaytestEngine, "designations">
): boolean {
  return state.designations.citysBlessing;
}

/** True while the Ring has not tempted the player, so there is no temptation to remove. */
export function hasNoRingTemptation(
  state: Pick<PlaytestEngine, "designations">
): boolean {
  return state.designations.ringTemptations === 0;
}

/** True while it is neither day nor night, as the game starts (CR 732.1). */
export function isNeitherDayNorNight(
  state: Pick<PlaytestEngine, "designations">
): boolean {
  return state.designations.dayNight === "neither";
}

/** True when it already is `dayNight`, so making it so again changes nothing (CR 732.1a). */
export function isAlreadyDayNight(
  state: Pick<PlaytestEngine, "designations">,
  target: { readonly dayNight: DayOrNight }
): boolean {
  return state.designations.dayNight === target.dayNight;
}

/**
 * True when the player has lost on poison: ten or more counters (CR 104.3d, 122.1f, 704.5c).
 * Derived from the count alone, so taking a counter off lifts the mark.
 */
export function hasLostOnPoison(
  state: Pick<PlaytestEngine, "designations">
): boolean {
  return state.designations.poison >= POISON_TO_LOSE;
}

// ─── Transitions ──────────────────────────────────────────────────────────
/**
 * Puts counters on the player or takes them off, with one log line.
 *
 * Returns the same state while a bottom choice is pending (CR 103.5) and for a change
 * `refusesCounterChange` names: zero, a fraction, or a count that would go below zero.
 *
 * @param change - which counter and how many; negative removes
 */
export function applyPlayerCounter(
  state: PlaytestEngine,
  change: PlayerCounterChange
): PlaytestEngine {
  if (isChoosingBottom(state)) return state;
  if (refusesCounterChange(state, change)) return state;
  const total = state.designations[change.counter] + change.amount;

  return logNote(state, {
    patch: {
      designations: { ...state.designations, [change.counter]: total },
    },
    message: counterMessage(change, total),
  });
}

/**
 * Gives the player the city's blessing, with one log line. Once the player has it, it stays for
 * the rest of the game (CR 702.131a, 702.131b: "for the rest of the game"); only
 * `applyRemoveCitysBlessing`, the player's own correction, takes it off.
 *
 * Returns the same state while a bottom choice is pending (CR 103.5) and when the player
 * already has it.
 */
export function applyGainCitysBlessing(state: PlaytestEngine): PlaytestEngine {
  if (isChoosingBottom(state) || hasCitysBlessing(state)) return state;

  return logNote(state, {
    patch: { designations: { ...state.designations, citysBlessing: true } },
    message: { key: "gotCitysBlessing" },
  });
}

/**
 * Makes it day or night, with one log line. The game starts with neither and can become day or
 * night (CR 732.1); "day becomes night" and "night becomes day" swap them (CR 732.1a). No game
 * event makes it neither again (`applyClearDayNight` corrects a mistake).
 *
 * Returns the same state while a bottom choice is pending (CR 103.5) and when it already is
 * `dayNight`.
 */
export function applySetDayNight(
  state: PlaytestEngine,
  dayNight: DayOrNight
): PlaytestEngine {
  if (isChoosingBottom(state) || isAlreadyDayNight(state, { dayNight })) {
    return state;
  }
  return logNote(state, {
    patch: { designations: { ...state.designations, dayNight } },
    message: dayNightMessage(state.designations.dayNight, dayNight),
  });
}

/**
 * Gives the player the monarch or the initiative, or takes it away, with one log line. Only one
 * player has either at a time (CR 726.3, 727.3), so an imagined opponent becoming the monarch or
 * taking the initiative is the player switching it off.
 *
 * Returns the same state while a bottom choice is pending (CR 103.5).
 */
export function applyToggleDesignation(
  state: PlaytestEngine,
  designation: ToggledDesignation
): PlaytestEngine {
  if (isChoosingBottom(state)) return state;
  const has = !state.designations[designation];

  return logNote(state, {
    patch: { designations: { ...state.designations, [designation]: has } },
    message: { key: TOGGLE_KEYS[designation][has ? "taken" : "lost"] },
  });
}

/**
 * Records that the Ring tempted the player once more (CR 701.54a), with one log line. In a
 * game the count only grows. Choosing a Ring-bearer is out of scope.
 *
 * Returns the same state while a bottom choice is pending (CR 103.5).
 */
export function applyRingTempts(state: PlaytestEngine): PlaytestEngine {
  if (isChoosingBottom(state)) return state;
  const ringTemptations = state.designations.ringTemptations + 1;

  return logNote(state, {
    patch: { designations: { ...state.designations, ringTemptations } },
    message: { key: "ringTempted", params: { total: ringTemptations } },
  });
}

// ─── Helpers ──────────────────────────────────────────────────────────────
/** The log messages of a toggled designation; each is a `PlaytestLogMessage` without parameters. */
type DesignationLogKey =
  | "becameMonarch"
  | "opponentBecameMonarch"
  | "tookInitiative"
  | "opponentTookInitiative";

/** The log message when the player takes a designation, and when an opponent takes it away. */
const TOGGLE_KEYS: Readonly<
  Record<
    ToggledDesignation,
    { readonly taken: DesignationLogKey; readonly lost: DesignationLogKey }
  >
> = {
  monarch: { taken: "becameMonarch", lost: "opponentBecameMonarch" },
  initiative: { taken: "tookInitiative", lost: "opponentTookInitiative" },
};

/** Day or night begins from neither, or the two swap (CR 732.1, 732.1a). */
function dayNightMessage(from: DayNight, to: DayOrNight): PlaytestLogMessage {
  return {
    key: from === "neither" ? "dayNightBegan" : "dayNightSwapped",
    params: { to },
  };
}

/** Counters gained or lost, how many, and the count they leave. */
function counterMessage(
  change: PlayerCounterChange,
  total: number
): PlaytestLogMessage {
  return {
    key: change.amount > 0 ? "playerCountersGained" : "playerCountersLost",
    params: { counter: change.counter, count: Math.abs(change.amount), total },
  };
}
