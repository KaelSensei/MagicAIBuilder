/**
 * Whose deck gets the first deck checklist (I-39 functional requirement 5.1): a guest's, who has
 * one deck, and an account's only deck.
 *
 * Identity, pure. In the builder's first load, so the rest of the checklist stays out of this file
 * (`first-build.ts`, in the panel's own chunk).
 *
 * @module onboarding/first-deck
 */
import { isGuestDeckId } from "@/lib/deck/guest-deck";

/** What the deck store knows of the player's library. */
export interface KnownLibrary {
  /** The decks held, by id. */
  readonly decks: Readonly<Record<string, unknown>>;
  /** Whether `decks` holds the player's whole library: a deck opened by its address comes alone. */
  readonly isLibraryWhole: boolean;
}

/**
 * Whether `deckId` is a player's first deck.
 *
 * @param deckId - the open deck
 * @param library - what the store holds; a library read in part answers no, as the decks it misses
 *   may be many
 * @returns true for the guest deck, and for the one deck of an account. A guest deck left in the
 *   browser of a signed-in player does not count as a second one.
 */
export function isFirstDeck(deckId: string, library: KnownLibrary): boolean {
  if (isGuestDeckId(deckId)) return true;
  return (
    library.isLibraryWhole &&
    Object.keys(library.decks).every((id) => id === deckId || isGuestDeckId(id))
  );
}
