/**
 * What the wizard tells the player of the printings of a deck it filled: how they were chosen, and
 * which cards pass the player's limit per card in them (I-57 requirements 3.4 and 3.5).
 *
 * Deck building, pure. It reads the rows the deck holds, not what was asked, so the price checked is
 * always that of the printing each card got.
 *
 * @module components/deck/built-deck-notes
 */
import { checkCardBudget, type CardBudgetCheck } from "@/lib/ai/card-budget";
import {
  addedPrintings,
  addedRows,
  pinnedAmong,
  type AddedPrintings,
  type DeckRows,
} from "@/lib/deck/added-printings";

/** Each is null when there is nothing to say of it. */
export interface DeckNotes {
  /** How the printings were chosen; null when the player saved no printing rule and pinned no card of it. */
  readonly printings: AddedPrintings | null;
  /** The cards over the player's limit, or without a price. */
  readonly budgetCheck: CardBudgetCheck | null;
}

export const NO_NOTES: DeckNotes = { printings: null, budgetCheck: null };

/** The deck filled, and what decided its printings. */
interface FilledDeckFacts {
  readonly before: DeckRows | undefined;
  readonly after: DeckRows | undefined;
  /** Whether a rule was asked, and whether it or a pin decided a card. */
  readonly asked: { readonly hasRule: boolean; readonly hasPinned: boolean };
  /** The most one card may cost in US dollars; null for no limit. */
  readonly maxPerCard: number | null;
}

/** @returns {@link NO_NOTES} when the deck is no longer held */
export function notesOnDeck({
  before,
  after,
  asked: { hasRule, hasPinned },
  maxPerCard,
}: FilledDeckFacts): DeckNotes {
  if (!before || !after) return NO_NOTES;
  const added = addedPrintings(before, after);
  const pinned = hasPinned ? pinnedAmong(added) : null;
  return {
    printings: hasRule ? added : pinned,
    budgetCheck: checkCardBudget(addedRows(before, after), maxPerCard),
  };
}
