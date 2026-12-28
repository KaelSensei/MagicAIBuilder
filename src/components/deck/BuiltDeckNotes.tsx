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
export function BuiltDeckNotes({ notes }: { readonly notes: DeckNotes }) {
  return (
    <>
      <AddedPrintingsNote printings={notes.printings} />
      <CardBudgetNote check={notes.budgetCheck} />
    </>
  );
}
