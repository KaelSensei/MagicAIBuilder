/**
 * What `GET /api/decks/[id]/printing-rule` answers: the rule of one deck, and the one it stands in
 * for (I-57 slice 10, requirement 5.1).
 *
 * Deck building, pure and safe in the browser.
 *
 * @module printing/deck-printing-rule
 */
import type { PrintingPreferenceFields } from "./printing-preference";

/** The rules a deck may follow. Both null: its cards keep the printings of today (D-46). */
export interface DeckPrintingRules {
  /** The deck's own rule, which goes first; null when it has none. */
  readonly deck: PrintingPreferenceFields | null;
  /** The rule its owner saved for every deck; null while they have saved none. */
  readonly account: PrintingPreferenceFields | null;
}

/** Whose rule a deck follows. */
export type RuleInForce = "deck" | "account" | "none";

/** @returns whose rule decides the cards added to the deck, their pins apart */
export function ruleInForce({ deck, account }: DeckPrintingRules): RuleInForce {
  if (deck) return "deck";
  return account ? "account" : "none";
}
