/**
 * The colours of a bracket: the builder badge's panel tint and border, a
 * bracket number, and the small "B3" tag of the deck lists.
 *
 * Deck building (ui). One source, so a bracket keeps one colour wherever the
 * app names it. The number is always written beside the colour (I-13 token
 * requirement 4: no status by hue alone).
 *
 * @module deck/bracket-badge-styles
 */
import type { BracketLevel } from "@/lib/deck/types";

/** The badge panel's background tint and border, by the bracket it shows. */
export const BRACKET_BG: Readonly<Record<BracketLevel, string>> = {
  1: "bg-green-500/10 border-green-500/30",
  2: "bg-blue-500/10 border-blue-500/30",
  3: "bg-amber-500/10 border-amber-500/30",
  4: "bg-red-500/10 border-red-500/30",
  5: "bg-fuchsia-500/10 border-fuchsia-500/30",
};

/** A bracket number's text colour. */
export const BRACKET_TEXT: Readonly<Record<BracketLevel, string>> = {
  1: "text-green-400",
  2: "text-blue-400",
  3: "text-amber-400",
  4: "text-red-400",
  5: "text-fuchsia-400",
};

/** The outlined "B3" tag of a deck in a list: number and edge in the bracket's colour. */
export const BRACKET_TAG: Readonly<Record<BracketLevel, string>> = {
  1: "text-green-400 border-green-500/40",
  2: "text-blue-400 border-blue-500/40",
  3: "text-amber-400 border-amber-500/40",
  4: "text-red-400 border-red-500/40",
  5: "text-fuchsia-400 border-fuchsia-500/40",
};

/**
 * The tag's classes for a bracket read as a plain number, as public deck
 * answers carry it. A number outside 1 to 5 takes bracket 2's colours.
 */
export function bracketTagClass(bracket: number): string {
  const byNumber: Readonly<Partial<Record<number, string>>> = BRACKET_TAG;
  return byNumber[bracket] ?? BRACKET_TAG[2];
}
