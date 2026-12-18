/**
 * Karsten's land count for a whole deck, read exactly as the Mana base check reads it (I-58 slice
 * 1), for screens that show the figure without the check: the completion page (I-76 requirement
 * 6.2).
 *
 * Deck analysis, pure. Not responsible for: the formula itself (`mana-base-tables.ts`) or its inputs
 * (`mana-base-check.ts`), which it reuses so both screens always give the same figure.
 *
 * @module deck/land-formula-of
 */
import { averageManaValue } from "./average-mana-value";
import { buildManaBaseCheck } from "./mana-base-check";
import type { LandCountTarget } from "./mana-base-tables";
import type { Deck } from "./types";

/**
 * The Mana base check's formula line on a deck: the average mana value of its nonland 99 and its
 * cheap ramp and draw. The command zone is outside the library (CR 903.6).
 *
 * @param deck - the deck, its commander and partner set apart as the builder keeps them
 * @returns the land count target, or null when the check does not model the deck's format
 */
export function landFormulaOf(deck: Deck): LandCountTarget | null {
  const check = buildManaBaseCheck({
    deck,
    averageManaValue: averageManaValue(deck.cards),
  });
  return check.kind === "commander" ? check.formula.target : null;
}
