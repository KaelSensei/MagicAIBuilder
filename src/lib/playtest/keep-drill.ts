/**
 * The keep drill: opening hands one after another, the player's call on each, then the guide's
 * verdict (I-07, US-07-119 and US-07-120).
 *
 * Context: playtest. A drill is a value: `startKeepDrill` deals its first hand, `answerDrillHand`
 * takes the call and only then works out the guide's advice (`keep-rules.ts`), `nextDrillHand`
 * deals again and `drillResult` adds the score up. It goes on until the player ends it.
 * Rules: a hand of seven (CR 103.5) and the free first mulligan of a multiplayer game
 * (CR 103.5c), whatever the start screen's multiplayer box says.
 * Pure: the shuffle's random source comes in through `deps`. Not a game: it never reaches the
 * playtest store, so no hand of a drill can be recorded as a playtest session.
 * Not responsible for which formats have keep rules (`hasComputedKeepRules`).
 *
 * @module playtest/keep-drill
 */

import type { Deck, DeckCard } from "@/lib/deck/types";
import { OPENING_HAND_SIZE } from "@/lib/deck/game-constants";
import { buildSetup, dealFrom, type PlaytestSetup } from "./deal";
import type { PlaytestDeps, PlaytestEngine } from "./engine";
import {
  adviseKeep,
  classifyHand,
  type KeepAdvice,
  type SevenCardStage,
} from "./keep-rules";

/**
 * The mulligans behind each hand of a drill. A multiplayer game's first mulligan is free, so the
 * second hand is a whole seven too (CR 103.5c).
 */
export const DRILL_MULLIGANS: Readonly<
  Record<
    SevenCardStage,
    Pick<
      PlaytestEngine,
      "mulliganCount" | "firstMulliganFree" | "cardsToBottom"
    >
  >
> = {
  firstSeven: { mulliganCount: 0, firstMulliganFree: true, cardsToBottom: 0 },
  freeSeven: { mulliganCount: 1, firstMulliganFree: true, cardsToBottom: 0 },
};

/** What the player says to a hand. */
export type DrillCall = "keep" | "mulligan";

/**
 * How a call compares with the guide: the same verdict or the other one, or no clear verdict to
 * compare with, because the margin is within 2% (`judgment`) or no rule covers the hand (`noRule`).
 */
export type DrillOutcome = "matched" | "missed" | "judgment" | "noRule";

/** How many of a drill's calls had each outcome. */
export type DrillScore = Readonly<Record<DrillOutcome, number>>;

const NO_CALLS: DrillScore = { matched: 0, missed: 0, judgment: 0, noRule: 0 };

/** The player's call on a hand, and the guide's advice it reveals. */
export interface DrillAnswer {
  readonly call: DrillCall;
  readonly advice: KeepAdvice;
  readonly outcome: DrillOutcome;
}

/** One drill: the hand on the table, the player's call on it, and the calls so far. */
export interface KeepDrill {
  /** The deck as it is dealt, kept so every hand comes from the whole of it. */
  readonly setup: PlaytestSetup;
  /** The deck's target bracket, whose margins the guide's advice reads. */
  readonly bracket: Deck["targetBracket"];
  /** Which hand of the drill this is, from 1. */
  readonly number: number;
  readonly hand: readonly DeckCard[];
  readonly stage: SevenCardStage;
  /** Null until the player has called this hand. */
  readonly answer: DrillAnswer | null;
  /** The calls so far, the one on this hand included once it is made. */
  readonly score: DrillScore;
}

/**
 * Starts a drill on the first seven of a multiplayer game.
 *
 * @param deck - the deck to deal; only its main deck is
 * @param deps - the random source of the shuffle
 * @returns the drill, waiting for the first call; null when the main deck has fewer than the
 *   seven cards of a hand
 */
export function startKeepDrill(
  deck: Deck,
  deps: Pick<PlaytestDeps, "random">
): KeepDrill | null {
  // The table size does not change which cards are dealt; `DRILL_MULLIGANS` holds the rule.
  const setup = buildSetup(deck, {});
  if (setup.cards.length < OPENING_HAND_SIZE) return null;
  return {
    setup,
    bracket: deck.targetBracket,
    number: 1,
    hand: dealFrom(setup, deps).hand,
    stage: "firstSeven",
    answer: null,
    score: NO_CALLS,
  };
}

/**
 * Records the player's call on the hand on the table and reveals the guide's advice.
 *
 * @returns the drill with the answer and its outcome counted; the same drill when this hand has
 *   its call already, so a player cannot change it after the verdict
 */
export function answerDrillHand(drill: KeepDrill, call: DrillCall): KeepDrill {
  if (drill.answer !== null) return drill;
  const advice = adviseKeep({
    hand: classifyHand(drill.hand),
    mulligan: DRILL_MULLIGANS[drill.stage],
    bracket: drill.bracket,
  });
  const outcome = outcomeOf(call, advice);
  return {
    ...drill,
    answer: { call, advice, outcome },
    score: { ...drill.score, [outcome]: drill.score[outcome] + 1 },
  };
}

/** Compares a call with the guide's advice. */
function outcomeOf(call: DrillCall, advice: KeepAdvice): DrillOutcome {
  if (advice.kind === "noRule") return "noRule";
  if (advice.verdict === "judgment") return "judgment";
  return advice.verdict === call ? "matched" : "missed";
}

/** What a score adds up to at the end of a drill. */
export interface DrillResult {
  /** The calls on hands with a clear verdict; the others are counted apart in the score. */
  readonly scored: number;
  /** The share of those calls that matched the guide, from 0 to 1; null when there is none. */
  readonly share: number | null;
}

/** Works out the share of calls that matched the guide. */
export function drillResult(score: DrillScore): DrillResult {
  const scored = score.matched + score.missed;
  return { scored, share: scored === 0 ? null : score.matched / scored };
}

/**
 * The stage of the hand that follows: the free seven after a mulligan on the first seven, and
 * otherwise the first seven of another game. A drill never goes to six cards, for which the guide
 * publishes no table.
 */
export function nextDrillStage(
  drill: Pick<KeepDrill, "stage" | "answer">
): SevenCardStage {
  return drill.stage === "firstSeven" && drill.answer?.call === "mulligan"
    ? "freeSeven"
    : "firstSeven";
}

/**
 * Shuffles the main deck again and deals the hand that follows (CR 103.5).
 *
 * @returns the next hand to call; the same drill while the hand on the table waits for its call
 */
export function nextDrillHand(
  drill: KeepDrill,
  deps: Pick<PlaytestDeps, "random">
): KeepDrill {
  if (drill.answer === null) return drill;
  return {
    ...drill,
    number: drill.number + 1,
    hand: dealFrom(drill.setup, deps).hand,
    stage: nextDrillStage(drill),
    answer: null,
  };
}
