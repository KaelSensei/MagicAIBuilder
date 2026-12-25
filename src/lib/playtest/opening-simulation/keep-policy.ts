/**
 * The named mulligan policies the opening simulation plays by: which hands each one keeps, and
 * which cards go on the bottom (I-21 requirements 3.1, 3.4 and 3.5).
 *
 * Context: playtest, the opening simulation. Pure. "2 to 5 lands" looks at lands only and fits
 * every format. The five bracket policies are the keep tables the playtest's advice already reads
 * (`keep-rules.ts`), whose source is the opening-hands guide's goldfish model. A simulation needs
 * an answer for every hand, so this module also decides what those tables leave open:
 *
 * - a judgment call goes the way its margin leans: kept when keeping is worth at least as much as
 *   the mulligan, which is the guide's own definition of the best rule ("The model");
 * - six cards, and a seven the guide has no figure or rule for, are kept with 2 to 4 lands: the
 *   rule for six of the guide's checklist for brackets 1 and 2 (Karsten's six-card rule);
 * - five cards are always kept, so that every game has an opening hand.
 *
 * Every policy puts the same cards on the bottom, after the guide's "What to put on the bottom":
 * lands above three, then the most expensive cards.
 * Not responsible for: how many cards go to the bottom (`keptOpeningHandSize`, CR 103.5).
 *
 * @module playtest/opening-simulation/keep-policy
 */
import type { DeckFormat } from "@/lib/deck/formats";
import { OPENING_HAND_SIZE } from "@/lib/deck/game-constants";
import type { MulliganTally } from "@/lib/playtest/engine/mulligan";
import {
  adviseKeep,
  hasComputedKeepRules,
  KEEP_BRACKETS,
  type HandClass,
  type KeepAdvice,
  type KeepBracket,
} from "@/lib/playtest/keep-rules";
import type { SimulatedCard } from "./simulated-library";

/** A policy's name: "2 to 5 lands", or the keep rule of a bracket. */
export type KeepPolicy = "lands" | KeepBracket;

/** Land counts, both ends included. */
interface LandRange {
  readonly fewest: number;
  readonly most: number;
}

/** The lands a hand kept by the "lands" policy holds. */
export const KEPT_LANDS: LandRange = { fewest: 2, most: 5 };

/** The lands a bracket policy keeps six cards with, and a seven the guide does not cover. */
export const UNCOVERED_HAND_LANDS: LandRange = { fewest: 2, most: 4 };

/** The hand size every policy keeps whatever it holds, so that every game has an opening hand. */
export const SMALLEST_HAND = 5;

/** The lands every policy keeps before it puts any on the bottom. */
export const LANDS_KEPT_FIRST = 3;

/**
 * The policies a deck of a format may be played by, the default first. The bracket rules come from
 * a model of 99 cards and a commander, so they are offered in Commander only.
 */
export function policiesFor(format: DeckFormat): readonly KeepPolicy[] {
  return hasComputedKeepRules(format) ? ["lands", ...KEEP_BRACKETS] : ["lands"];
}

const isWithin = (lands: number, { fewest, most }: LandRange): boolean =>
  lands >= fewest && lands <= most;

/** Whether a bracket policy keeps a hand on this advice, which may leave the answer open. */
function followsAdvice(advice: KeepAdvice, lands: number): boolean {
  switch (advice.kind) {
    case "bracket":
      return advice.marginPct >= 0;
    case "generic":
      return advice.verdict === "keep";
    case "noRule":
      return isWithin(lands, UNCOVERED_HAND_LANDS);
  }
  const exhaustive: never = advice;
  return exhaustive;
}

/** Whether a policy keeps a hand of more than {@link SMALLEST_HAND} cards. */
function keepsClass(
  policy: KeepPolicy,
  hand: HandClass,
  mulligan: MulliganTally
): boolean {
  if (policy === "lands") return isWithin(hand.lands, KEPT_LANDS);
  return followsAdvice(
    adviseKeep({ hand, mulligan, bracket: policy }),
    hand.lands
  );
}

/**
 * Whether a policy keeps a hand, once its cards for the bottom are gone (CR 103.5: they go before
 * the player decides).
 *
 * @param policy - the policy played by
 * @param cards - the cards left in hand
 * @param mulligan - the mulligans taken, and whether the first one is free (CR 103.5c): what comes
 *   after the hand decides how good it must be
 * @returns true for any hand of {@link SMALLEST_HAND} cards or fewer
 */
export function keepsHand(
  policy: KeepPolicy,
  cards: readonly SimulatedCard[],
  mulligan: MulliganTally
): boolean {
  if (cards.length <= SMALLEST_HAND) return true;
  let lands = 0;
  let cheapRamp = 0;
  for (const card of cards) {
    if (card.kind === "land") lands += 1;
    else if (card.isCheapRamp) cheapRamp += 1;
  }
  return keepsClass(policy, { lands, cheapRamp }, mulligan);
}

/**
 * The land counts a policy keeps a seven-card hand with, so that the screen can state the rule in
 * the policy's own terms.
 *
 * @example
 * keptLandCounts(3, 1, { mulliganCount: 0, firstMulliganFree: true }); // → [2, 3, 4]
 *
 * @param policy - the policy to describe
 * @param cheapRamp - the cheap ramp in the hand; the guide treats two and more alike
 * @param mulligan - as in {@link keepsHand}; the hand must be one of seven cards
 */
export function keptLandCounts(
  policy: KeepPolicy,
  cheapRamp: number,
  mulligan: MulliganTally
): readonly number[] {
  return Array.from(
    { length: OPENING_HAND_SIZE - cheapRamp + 1 },
    (_, lands) => lands
  ).filter((lands) => keepsClass(policy, { lands, cheapRamp }, mulligan));
}

/** Lands that make more of the deck's colours come first; equal ones stay in the order dealt. */
function lands(hand: readonly SimulatedCard[]): readonly SimulatedCard[] {
  return hand
    .flatMap((card) => (card.kind === "land" ? [card] : []))
    .sort((a, b) => b.colours.length - a.colours.length);
}

/** The spells of a hand, cheapest first; equal ones stay in the order dealt. */
function spells(hand: readonly SimulatedCard[]): readonly SimulatedCard[] {
  return hand
    .flatMap((card) => (card.kind === "spell" ? [card] : []))
    .sort((a, b) => a.manaValue - b.manaValue);
}

/**
 * The hand left from the seven cards of a London mulligan after the rest go to the bottom
 * (CR 103.5: the player chooses which). Lands above three go first, those that make the fewest
 * colours before the others, then the spells of highest mana value.
 *
 * @param seven - the cards drawn
 * @param size - the cards to keep
 * @returns the kept cards; all of `seven`, as dealt, when none goes to the bottom
 */
export function handAfterBottoming(
  seven: readonly SimulatedCard[],
  size: number
): readonly SimulatedCard[] {
  if (size >= seven.length) return seven;
  const ownLands = lands(seven);
  return [
    ...ownLands.slice(0, LANDS_KEPT_FIRST),
    ...spells(seven),
    ...ownLands.slice(LANDS_KEPT_FIRST),
  ].slice(0, size);
}
