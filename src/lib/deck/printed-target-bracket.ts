/**
 * The bracket a public preview prints for a deck, shared by the deck image and
 * the version of its address so the two never disagree.
 *
 * Deck-building context, pure. It is the target its author keeps on the deck,
 * never our estimate. The column defaults to 3 (prisma/schema.prisma), so a
 * stored 3 is not proof of a declaration: the copy says "Target bracket", as
 * the deck page and the link preview do (#2212).
 *
 * @module deck/printed-target-bracket
 */
import { parseBracketLevel, type BracketLevel } from "@/lib/constants/brackets";
import { getFormatConfig } from "@/lib/deck/formats";

/** The stored columns the rule reads. */
export interface TargetBracketColumns {
  readonly format: string;
  readonly targetBracket: number;
}

/**
 * The target bracket to print.
 *
 * @param deck - the deck's stored format and target bracket
 * @returns the bracket; null for a format without brackets, whose stored
 *   value nobody chose, and for a number that is not a bracket
 */
export function printedTargetBracket(
  deck: TargetBracketColumns
): BracketLevel | null {
  return getFormatConfig(deck.format).hasBracketScoring
    ? parseBracketLevel(deck.targetBracket)
    : null;
}
