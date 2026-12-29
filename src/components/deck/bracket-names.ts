/**
 * The five brackets with their names, in one line, for the places that show the
 * numbers alone (I-64 requirement 4.5).
 *
 * Deck building (ui).
 *
 * @module deck/bracket-names
 */
import { BRACKET_LEVELS, type BracketLevel } from "@/lib/constants/brackets";

/**
 * @param nameOf - a bracket's official name in the reader's language
 * @returns "1 Exhibition · 2 Battlecruiser · …"
 */
export function bracketNamesLine(
  nameOf: (level: BracketLevel) => string
): string {
  return BRACKET_LEVELS.map((level) => `${level} ${nameOf(level)}`).join(" · ");
}
