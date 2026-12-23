/**
 * Sorts the deck's warnings by the action they ask for: fix the list, tune the strategy, or read
 * an optional advice.
 *
 * Deck analysis, pure. The group follows from a warning's kind, never from its words, so it is the
 * same in every language.
 *
 * @module deck/warning-groups
 */
import type { DeckWarning } from "./deck-warning";

/** The deck's warnings, each in one group, in the order they came. */
export interface DeckWarningGroups {
  readonly legality: readonly DeckWarning[];
  readonly strategy: readonly DeckWarning[];
  readonly advice: readonly DeckWarning[];
}

/** The group of every kind of warning. */
const GROUP_OF_KIND = {
  bannedCards: "legality",
  colorIdentity: "legality",
  incompleteDeck: "legality",
  companionBanned: "legality",
  companionNotInFormat: "legality",
  companionColors: "legality",
  companionManaValue: "legality",
  companionLowManaValue: "legality",
  companionOddManaValue: "legality",
  companionEvenManaValue: "legality",
  companionRepeatedSymbol: "legality",
  companionCreatureType: "legality",
  companionNoSharedType: "legality",
  companionFixedDeckSize: "legality",
  companionTooFewCards: "legality",
  companionMulticolor: "legality",
  companionNonlandLimit: "legality",
  twoCardCombos: "strategy",
  gameChangerFloor: "strategy",
  lowRamp: "strategy",
  lowDraw: "strategy",
  lowLands: "strategy",
  gameChangers: "advice",
} as const satisfies Record<DeckWarning["kind"], keyof DeckWarningGroups>;

/**
 * Groups the deck's warnings by the action they require.
 *
 * @param warnings - the warnings of `BracketScore.warnings`
 * @returns every warning in its group
 */
export function groupDeckWarnings(
  warnings: readonly DeckWarning[]
): DeckWarningGroups {
  const legality: DeckWarning[] = [];
  const strategy: DeckWarning[] = [];
  const advice: DeckWarning[] = [];
  const groups = { legality, strategy, advice };
  for (const warning of warnings) {
    groups[GROUP_OF_KIND[warning.kind]].push(warning);
  }
  return groups;
}
