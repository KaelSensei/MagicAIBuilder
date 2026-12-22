/**
 * Acting on several permanents at once: tapping or untapping an attack force, or sending a board
 * to the graveyard, to exile or back to the hand (I-07, US-07-115).
 *
 * Context: playtest, the engine. The battlefield's group bar
 * (`components/playtest/BattlefieldGroupActions.tsx`) and the move keys (`hotkeys.ts`) send the
 * `setTapped` and `movePermanents` commands, which land here. Each is one undo step and one log
 * line, whatever the number of permanents.
 * Rules (MagicCompRules-20261106.txt): only an untapped permanent can be tapped (CR 701.26a) and
 * only a tapped one untapped (CR 701.26b); a token that leaves the battlefield ceases to exist
 * (CR 111.7).
 * Not responsible for: one permanent alone (`battlefield.ts`, `zones.ts`), or untapping them all
 * (`applyUntapAll`).
 *
 * @module playtest/engine/permanent-group
 */

import { takeChosen, type ChosenCards } from "./chosen-cards";
import { pushHistory } from "./history";
import { isChoosingBottom } from "./mulligan";
import { defaultPlaytestDeps, type PlaytestDeps } from "./ports";
import type {
  PermanentDestination,
  PlaytestEngine,
  PlaytestEnginePatch,
} from "./types";

/** Permanents to turn, and the state they should all end in. */
export interface PermanentTurn extends ChosenCards {
  readonly tapped: boolean;
}

/** Permanents that leave the battlefield together, and where they go. */
export interface PermanentDeparture extends ChosenCards {
  readonly to: PermanentDestination;
}

/**
 * Taps the chosen permanents, or untaps them. One already in that state stays as it is, and the
 * log line names only those that turned.
 *
 * Returns the same state when no permanent is named, one is named twice or is not on the
 * battlefield, when none would turn, and while a bottom choice is pending (CR 103.5).
 *
 * @param deps - only `clock` is read, to stamp the undo entry
 */
export function applySetTapped(
  state: PlaytestEngine,
  turn: PermanentTurn,
  deps: PlaytestDeps = defaultPlaytestDeps
): PlaytestEngine {
  if (isChoosingBottom(state)) return state;
  const { tapped } = turn;
  const turned = takeChosen(state.battlefield, turn)?.taken.filter(
    (card) => card.tapped !== tapped
  );
  if (turned === undefined || turned.length === 0) return state;

  const turnedIds = new Set(turned.map((card) => card.id));
  return pushHistory(state, deps.clock, {
    patch: {
      battlefield: state.battlefield.map((card) =>
        turnedIds.has(card.id) ? { ...card, tapped } : card
      ),
    },
    message: {
      key: tapped ? "tappedPermanents" : "untappedPermanents",
      params: { cards: turned.map((card) => card.name) },
    },
  });
}

/**
 * Sends the chosen permanents to one zone, after the cards already there, in the order chosen.
 *
 * A token or a playtest-only copy ceases to exist instead (CR 111.7); the log line still names
 * it, since the player sent it away with the others. Returns the same state when no permanent is
 * named, one is named twice or is not on the battlefield, and while a bottom choice is pending
 * (CR 103.5).
 *
 * @param deps - only `clock` is read, to stamp the undo entry
 */
export function applyMovePermanents(
  state: PlaytestEngine,
  departure: PermanentDeparture,
  deps: PlaytestDeps = defaultPlaytestDeps
): PlaytestEngine {
  if (isChoosingBottom(state)) return state;
  const board = takeChosen(state.battlefield, departure);
  if (board === null) return state;

  const { to } = departure;
  const patch: PlaytestEnginePatch = { battlefield: board.left };
  patch[to] = [
    ...state[to],
    ...board.taken.filter((card) => card.isSessionCopy !== true),
  ];
  return pushHistory(state, deps.clock, {
    patch,
    message: {
      key: "movedPermanents",
      params: { cards: board.taken.map((card) => card.name), to },
    },
  });
}
