/**
 * The bracket My Decks reads for a deck: one rule for the tag on its card and
 * its table row, the sort and the filter.
 *
 * Deck-building context, pure. It is a bracket the owner chose or the stored
 * target, never our estimate (I-77 11.2). Not responsible for: the bracket a
 * public page prints, which is always the target (`printed-target-bracket`).
 *
 * @module deck/library-bracket
 */
import type { BracketLevel } from "@/lib/constants/brackets";
import { getFormatConfig } from "./formats";
import type { Deck } from "./types";

/** A deck's bracket in the library. */
export interface LibraryBracket {
  readonly level: BracketLevel;
  /** Set by hand (I-77 1.6), rather than read from the target. */
  readonly setByHand: boolean;
}

/**
 * The bracket of a deck in the library: the one set by hand, or the target.
 *
 * @param deck - the deck's format and its two stored brackets
 * @returns null in a format without brackets (`hasBracketScoring`), whose
 *   stored values say nothing of the deck
 */
export function libraryBracket(
  deck: Pick<Deck, "format" | "targetBracket" | "manualBracket">
): LibraryBracket | null {
  if (!getFormatConfig(deck.format).hasBracketScoring) return null;
  return {
    level: deck.manualBracket ?? deck.targetBracket,
    setByHand: Boolean(deck.manualBracket),
  };
}
