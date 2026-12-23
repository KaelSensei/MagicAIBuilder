/**
 * Undo and redo: how a step is recorded, and how the last move of cards is taken back and
 * restored.
 *
 * A step is one of two kinds, and each transition says which by the function it records with:
 * - a **move of cards** (`pushHistory`) puts cards in other zones or in another order, or starts
 *   a turn. Undo takes these back, the last one first.
 * - a **note** (`logNote`) is what the player sets by hand: life, commander damage, counters,
 *   designations, a tap, the step of the turn, a die, a line of the log. Undo passes over it and
 *   leaves it as it is (I-07, "Undo the last zone change"). A mistaken note has its own correction,
 *   which is a note too.
 *
 * Only a move changes which cards a zone holds, so the zones always hold what the last move left
 * in them. Undo and redo rely on it: they put whole zones back, and no card is lost.
 *
 * Context: playtest, the engine. Every other `engine/` module records through this one; the
 * buttons under the board and the keys reach `applyUndo` and `applyRedo` through the store.
 * Not responsible for: the content of the log lines (each transition writes its own) or the
 * bottom-choice guard, which both deliberately skip: they are allowed while a mulligan waits for
 * its bottom cards (CR 103.5; see `isChoosingBottom`).
 *
 * @module playtest/engine/history
 */

import type { Clock } from "./ports";
import type {
  BattlefieldCard,
  CardMove,
  GameTable,
  PlaytestActionLogEntry,
  PlaytestEngine,
  PlaytestEnginePatch,
  PlaytestLogMessage,
} from "./types";

// ─── Undo and redo ───────────────────────────────────────────────────────
/**
 * Takes back the last move of cards: the zones and their order are as they were before it, and
 * what the player noted since stays. A line of the move that the player has rewritten holds their
 * own words (it is another object by then), so it stays too.
 *
 * Returns the same state when there is no move to take back.
 */
export function applyUndo(state: PlaytestEngine): PlaytestEngine {
  const move = state.history.at(0);
  if (move === undefined) return state;

  const next = {
    ...state,
    ...tableAt(state, { from: move.after, to: move.before }),
    actionLog: state.actionLog.filter((line) => !move.lines.includes(line)),
  };
  const undone: CardMove = {
    ...move,
    before: tableOf(next),
    after: tableOf(state),
    lines: state.actionLog.filter((line) => move.lines.includes(line)),
  };
  return {
    ...next,
    history: state.history.slice(1),
    undoneMoves: [undone, ...state.undoneMoves],
  };
}

/**
 * Restores what the last undo took back: its cards, with the counters and taps they had, and its
 * log lines in their place. What the player noted since the undo stays.
 *
 * Returns the same state when no undone move is left; a new move of cards forgets them all.
 */
export function applyRedo(state: PlaytestEngine): PlaytestEngine {
  const move = state.undoneMoves.at(0);
  if (move === undefined) return state;

  const next = {
    ...state,
    ...tableAt(state, { from: move.before, to: move.after }),
    actionLog: withLines(state.actionLog, move.lines),
  };
  const redone: CardMove = {
    ...move,
    before: tableOf(state),
    after: tableOf(next),
  };
  return {
    ...next,
    history: [redone, ...state.history],
    undoneMoves: state.undoneMoves.slice(1),
  };
}

/** What an undo took back or a redo restored, for the player to read. */
export interface HistoryNotice extends Pick<CardMove, "timestamp" | "message"> {
  readonly kind: "undone" | "redone";
}

/** What the next undo or redo says once it is done, or null when it would change nothing. */
export function historyNotice(
  state: PlaytestEngine,
  type: "undo" | "redo"
): HistoryNotice | null {
  const [moves, kind] =
    type === "undo"
      ? ([state.history, "undone"] as const)
      : ([state.undoneMoves, "redone"] as const);
  const move = moves.at(0);
  if (move === undefined) return null;
  return { kind, timestamp: move.timestamp, message: move.message };
}

// ─── Transitions ──────────────────────────────────────────────────────────
/**
 * The evidence a transition attaches to its log line: what kind of move it was and its amounts,
 * plus the `turn` and `phase` the line belongs to when they differ from the state's (the line
 * that starts a turn is logged as of the new turn, `applyNextTurn`).
 */
export type ActionLogEvidence = Partial<
  Pick<
    PlaytestActionLogEntry,
    "kind" | "amount" | "lifeDelta" | "counterDelta" | "turn" | "phase"
  >
>;

/** What a transition records: the patch it applies and the line it logs. */
interface Transition {
  readonly patch: PlaytestEnginePatch;
  /** What the log line says, as a message key and its parameters (#1853). */
  readonly message: PlaytestLogMessage;
  readonly evidence?: ActionLogEvidence;
}

/**
 * Records a move of cards: applies its patch, logs its line, and keeps the move, stamped by
 * `clock`, for `applyUndo`. The moves undone before it are forgotten: a redo would put their cards
 * back on a table that has changed.
 *
 * A patch may already carry log lines of its own (the turn-1 draw a move takes on the way,
 * `takeFirstTurnDraw`); the new line follows them, and the whole move is one undo step.
 */
export function pushHistory(
  state: PlaytestEngine,
  clock: Clock,
  transition: Transition
): PlaytestEngine {
  const next = logNote(state, transition);
  const move: CardMove = {
    timestamp: clock.now(),
    message: transition.message,
    before: tableOf(state),
    after: tableOf(next),
    lines: next.actionLog.filter((line) => line.id >= state.nextActionId),
  };
  return { ...next, history: [move, ...state.history], undoneMoves: [] };
}

/**
 * Records what the player noted by hand: applies its patch and logs its line. Undo passes over
 * it and a redo stays possible, so the patch must leave every card in its zone and its place.
 */
export function logNote(
  state: PlaytestEngine,
  { patch, message, evidence }: Transition
): PlaytestEngine {
  const next = { ...state, ...patch };
  return {
    ...next,
    actionLog: [
      ...next.actionLog,
      logLine(state, next.nextActionId, { message, evidence }),
    ],
    nextActionId: next.nextActionId + 1,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────
/** One log line, stamped with the state's turn and step unless the evidence says otherwise. */
function logLine(
  state: PlaytestEngine,
  id: number,
  { message, evidence = {} }: Omit<Transition, "patch">
): PlaytestActionLogEntry {
  return {
    id,
    turn: evidence.turn ?? state.turn,
    phase: evidence.phase ?? state.phase,
    message,
    ...(evidence.kind ? { kind: evidence.kind } : {}),
    ...(evidence.amount ? { amount: evidence.amount } : {}),
    ...(evidence.lifeDelta !== undefined
      ? { lifeDelta: evidence.lifeDelta }
      : {}),
    ...(evidence.counterDelta !== undefined
      ? { counterDelta: evidence.counterDelta }
      : {}),
  };
}

/** The log with these lines back in their place: ids only go up, so they give the order. */
function withLines(
  log: readonly PlaytestActionLogEntry[],
  lines: readonly PlaytestActionLogEntry[]
): readonly PlaytestActionLogEntry[] {
  return [...log, ...lines].sort((a, b) => a.id - b.id);
}

/** The table as the last step left it, and the one to go to. */
interface TableChange {
  readonly from: GameTable;
  readonly to: GameTable;
}

/**
 * The table to go to, with what the player has changed on it since. The turn and its step are
 * those the step left behind only when it moved them: the player may have gone on since.
 */
function tableAt(now: PlaytestEngine, { from, to }: TableChange): GameTable {
  const movedOn = from.turn !== to.turn || from.phase !== to.phase;
  const { turn, phase } = movedOn ? to : now;
  return {
    ...to,
    turn,
    phase,
    battlefield: settledPermanents(now.battlefield, { from, to }),
  };
}

/**
 * The permanents of the battlefield to go to. One that is on it already stays as the player has
 * it now, unless the step itself turned it, as the start of a turn does (CR 502.3). One that is
 * not returns as it left: with the counters it had, and tapped if it was.
 */
function settledPermanents(
  now: readonly BattlefieldCard[],
  { from, to }: TableChange
): readonly BattlefieldCard[] {
  const nowById = new Map(now.map((card) => [card.id, card]));
  const fromById = new Map(from.battlefield.map((card) => [card.id, card]));
  return to.battlefield.map((card) => {
    const current = nowById.get(card.id);
    if (current === undefined) return card;
    const wasTurned = fromById.get(card.id)?.tapped !== card.tapped;
    return wasTurned ? { ...current, tapped: card.tapped } : current;
  });
}

/** The part of the game a move of cards changes. */
function tableOf(state: PlaytestEngine): GameTable {
  return {
    turn: state.turn,
    phase: state.phase,
    tookFirstTurnDraw: state.tookFirstTurnDraw,
    mulliganCount: state.mulliganCount,
    cardsToBottom: state.cardsToBottom,
    hand: state.hand,
    library: state.library,
    battlefield: state.battlefield,
    graveyard: state.graveyard,
    exile: state.exile,
    commandZone: state.commandZone,
  };
}
