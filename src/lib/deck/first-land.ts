/**
 * Whether a land can be the first land a player puts onto the battlefield, and if not, which
 * class keeps it from being one (I-58 requirement 3.8).
 *
 * Context: deck analysis, mana base (I-58). Pure. A land that cannot be the first land is not a
 * turn-1 source: a bounce land returns a land, and with none on the battlefield it returns
 * itself; a land that sacrifices a land as it enters has no land to sacrifice; a land that
 * requires a mana payment to stay has no mana to pay with. EDHcheck's Turn Clock had been
 * playing them on turn 1 and stopped (competitive landscape, fourteenth pass, 2026-11-14).
 * Not responsible for: whether a card is a land at all (`land-shape.ts`, which this reads), or
 * the words on screen.
 *
 * @module deck/first-land
 */
import { facesOf } from "@/lib/deck-lab/card-faces";

import { landShapeOf } from "./land-shape";
import type { DeckCard } from "./types";

/** The class that keeps a land from being the first land, as the spec names it (3.8). */
export type FirstLandBlocker =
  "returns-a-land" | "sacrifices-a-land" | "pays-to-stay";

/**
 * The Oracle wording of each class, checked in this order: Dormant Volcano is sacrificed
 * "unless you return an untapped Mountain", so it is a bounce land before a land that pays.
 */
const BLOCKER_WORDING: readonly (readonly [FirstLandBlocker, RegExp])[] = [
  [
    "returns-a-land",
    /\bwhen this land enters\b[^\n]*\breturn an? (?:untapped )?(?:land|plains|island|swamp|mountain|forest) you control to its owner's hand/i,
  ],
  ["sacrifices-a-land", /\bif this land would enter, sacrifice\b/i],
  ["pays-to-stay", /\bwhen this land enters, sacrifice it unless you pay\b/i],
];

/**
 * The class that keeps a deck card from being the first land, or `null` when it can be one or
 * is not a land (CR 305.1). A spell that can be a land is `null`: its land face is not one of
 * these classes today, and its weight is 2.7's business.
 *
 * @example
 * firstLandBlockerOf(simicGrowthChamber); // → "returns-a-land"
 * firstLandBlockerOf(commandTower); // → null
 *
 * @param card - a deck card, as added or as read back from a saved deck
 * @returns the blocking class, or `null`
 */
export function firstLandBlockerOf(card: DeckCard): FirstLandBlocker | null {
  if (landShapeOf(card).kind !== "land") return null;
  const { oracleText } = facesOf(card).front;
  const match = BLOCKER_WORDING.find(([, wording]) => wording.test(oracleText));
  return match === undefined ? null : match[0];
}
