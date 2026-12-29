"use client";
/**
 * The wizard's notes under a deck it finished: how its printings were chosen, and which cards pass
 * the player's limit per card in them (`built-deck-notes.ts`).
 *
 * Deck building (ui).
 *
 * @module components/deck/BuiltDeckNotes
 */
import { AddedPrintingsNote } from "./AddedPrintingsNote";
import type { DeckNotes } from "./built-deck-notes";
import { CardBudgetNote } from "./CardBudgetNote";

/** Always in the page while the deck is built: its live regions wait for the notes. */
export function BuiltDeckNotes({
  notes: { printings, budgetCheck },
}: {
  readonly notes: DeckNotes;
}) {
  const hasNotes = printings !== null || budgetCheck !== null;
  return (
    // One column for both, so that they start on the same line; without a note it takes no room.
    <div className={hasNotes ? "mt-4 w-full max-w-md space-y-3" : "sr-only"}>
      <AddedPrintingsNote printings={printings} />
      <CardBudgetNote check={budgetCheck} />
    </div>
  );
}
