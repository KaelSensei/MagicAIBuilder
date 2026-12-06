/**
 * The colours of the builder's bracket badge, per bracket: its panel's tint
 * and border, and the colour of a bracket number.
 *
 * Deck building (ui), shared by `BracketIndicator`, its header and its manual
 * picker, so a bracket keeps one colour wherever the badge names it.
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
