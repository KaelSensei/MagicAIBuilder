/**
 * The theme on a Rule 0 sheet: the handles the owner saved with the deck, and
 * the product's count of the cards on them (I-102 slice 5, requirement 5.1).
 *
 * The owner names the theme; nothing here infers one (I-102 1.1). It is a
 * count, never a grade (1.3), and neither the declared speed nor the bracket
 * estimate reads it (1.4, 5.2). It has no writer: the sheet's save never
 * carries it.
 * Not responsible for: reading the stored JSON (`lib/deck/stored-theme.ts`) or
 * counting (`lib/deck/theme-coverage.ts`).
 *
 * @module rule-zero/counted-theme
 */
import { readStoredTheme } from "@/lib/deck/stored-theme";
import {
  themeCoverage,
  type ThemeCoverage,
  type ThemeCoverageDeck,
} from "@/lib/deck/theme-coverage";
import type { DeckTheme } from "@/lib/deck/theme-match";
import type { Deck } from "@/lib/deck/types";

/** The owner's theme and the deck's count of it. */
export interface CountedTheme extends Pick<
  ThemeCoverage,
  "onTheme" | "denominator"
> {
  readonly theme: DeckTheme;
}

/**
 * Counts the deck's cards on the theme saved with it, as the Theme panel does.
 *
 * @param deck - the deck measured, with its theme as stored
 * @returns the theme and its count; `undefined` when the deck stores no theme,
 *   or one this version cannot read, because the line never appears without
 *   the owner's handles (5.1)
 */
export function countedTheme(
  deck: ThemeCoverageDeck & Pick<Deck, "theme">
): CountedTheme | undefined {
  const stored = readStoredTheme(deck.theme);
  if (stored.kind !== "theme") return undefined;
  const { onTheme, denominator } = themeCoverage(deck, stored.theme);
  return { theme: stored.theme, onTheme, denominator };
}
