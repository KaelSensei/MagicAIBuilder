/**
 * The mulligan policy the opening simulation plays by: which hands it keeps, and which cards it
 * puts on the bottom (I-21 requirements 3.1 and 3.4).
 *
 * Context: playtest, the opening simulation. Pure. The policy is the spec's "keep 2 to 5 lands".
 * It is a stated rule that makes runs comparable, not advice: the keep advice of the playtest
 * (`keep-rules.ts`) also weighs cheap ramp and the bracket, and offering it here is I-21 slice 4.
 * Which cards go to the bottom follows the opening-hands guide, "What to put on the bottom": lands
 * above three, then the most expensive cards.
 * Not responsible for: how many cards go to the bottom (`keptOpeningHandSize`, CR 103.5).
 *
 * @module playtest/opening-simulation/keep-policy
 */
import type { SimulatedCard } from "./simulated-library";

/** The lands a kept hand holds, both ends included. */
export const KEPT_LANDS = { fewest: 2, most: 5 } as const;

/** The hand size the policy keeps whatever it holds, so that every game has an opening hand. */
export const SMALLEST_HAND = 5;

/** The lands the policy keeps before it puts any on the bottom. */
export const LANDS_KEPT_FIRST = 3;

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
 * Whether the policy keeps a hand, once its cards for the bottom are gone (CR 103.5: they go
 * before the player decides).
 *
 * @param hand - the cards left in hand
 * @returns true with 2 to 5 lands, and for any hand of {@link SMALLEST_HAND} cards or fewer
 */
export function keepsHand(hand: readonly SimulatedCard[]): boolean {
  if (hand.length <= SMALLEST_HAND) return true;
  const count = lands(hand).length;
  return count >= KEPT_LANDS.fewest && count <= KEPT_LANDS.most;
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
