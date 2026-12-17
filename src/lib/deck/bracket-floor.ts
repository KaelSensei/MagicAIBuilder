// The lowest bracket a deck list can sit in under the official restrictions.
import {
  BRACKET_DEFINITIONS,
  BRACKET_LEVELS,
  PERMANENT_FAST_MANA,
  type BracketDefinition,
  type BracketLevel,
} from "@/lib/constants/brackets";

/** What a deck list shows against the official restrictions it can be checked for. */
export interface BracketSignals {
  readonly gameChangers: number;
  /** How many of those Game Changers are Permanent Fast Mana. */
  readonly permanentFastMana?: number;
  /** Two-card combos found in the list (Commander Spellbook infinites). */
  readonly twoCardCombos: number;
}

/** No restriction at all: the bracket every list fits. */
const UNRESTRICTED_BRACKET: BracketLevel = 5;

/**
 * Picks the Permanent Fast Mana cards out of a list of card names.
 *
 * @param names - card names, by exact Oracle name
 * @returns the names Wizards sorts as Permanent Fast Mana
 */
export function permanentFastManaIn(names: readonly string[]): string[] {
  const fastMana = new Set(PERMANENT_FAST_MANA);
  return names.filter((name) => fastMana.has(name));
}

function admits(
  definition: BracketDefinition,
  { gameChangers, permanentFastMana = 0, twoCardCombos }: BracketSignals
): boolean {
  return (
    gameChangers <= definition.maxGameChangers &&
    permanentFastMana <= definition.maxPermanentFastMana &&
    (twoCardCombos === 0 || definition.twoCardCombos === "unrestricted")
  );
}

/** A restriction read from the cards' Oracle text. */
export type CountedRestriction = "massLandDenial" | "extraTurns";

/**
 * Finds the lowest official bracket whose rules admit this many cards under
 * one restriction. A list cannot show an intent to take several extra turns,
 * so extra-turn cards set no floor, a blind spot of the estimate.
 *
 * @param rule - mass land denial or extra turns
 * @param count - the cards of the deck under that restriction, 0 or more
 * @returns the floor that restriction alone sets
 */
export function restrictionFloor(
  rule: CountedRestriction,
  count: number
): BracketLevel {
  return (
    BRACKET_LEVELS.find(
      (level) => count === 0 || BRACKET_DEFINITIONS[level][rule] !== "none"
    ) ?? UNRESTRICTED_BRACKET
  );
}

/**
 * Finds the lowest official bracket whose rules admit a deck's Game Changers,
 * Permanent Fast Mana and two-card combos.
 *
 * @param signals - the counts of the main deck and the command zone
 * @returns the bracket floor, from 1 to 5
 */
export function minimumBracket(signals: BracketSignals): BracketLevel {
  return (
    BRACKET_LEVELS.find((level) =>
      admits(BRACKET_DEFINITIONS[level], signals)
    ) ?? UNRESTRICTED_BRACKET
  );
}
