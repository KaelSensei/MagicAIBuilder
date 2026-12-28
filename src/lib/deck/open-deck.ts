/**
 * The deck open in the builder, read off the deck store.
 *
 * Deck building, pure: a selector for `useDeckStore`, or for its state read once.
 *
 * @module deck/open-deck
 */
import type { Deck } from "./types";

/** What the selector reads of the store. */
interface OpenDeckState {
  readonly decks: Readonly<Record<string, Deck>>;
  readonly activeDeckId: string | null;
}

/** @returns null when no deck is open, or when the open one is not loaded */
export function openDeckOf({
  decks,
  activeDeckId,
}: OpenDeckState): Deck | null {
  return activeDeckId === null ? null : (decks[activeDeckId] ?? null);
}
