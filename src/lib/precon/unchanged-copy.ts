/**
 * Whether the guest's working copy is still exactly as it was opened.
 *
 * The proof is a copy: the deck is kept, as the browser stores it, when a
 * precon opens, and compared whole later. Any difference, or a missing copy,
 * reads as changed, so a doubt never costs a guest an edit.
 *
 * @module precon/unchanged-copy
 */
import { serializeGuestDeck } from "@/lib/deck/guest-deck";
import type { Deck } from "@/lib/deck/types";

/** Named after the samples (I-39 slice 8), the first copies this browser could hold. */
const OPENED_COPY_STORAGE_KEY = "magic-ai-builder:guest-sample-opened:v1";

/** Keeps what `copy` holds as it opens. Without storage, it will read as changed. */
export function rememberOpenedCopy(copy: Deck): void {
  try {
    window.localStorage.setItem(
      OPENED_COPY_STORAGE_KEY,
      serializeGuestDeck(copy)
    );
  } catch {
    // No proof kept: the copy is then treated as the guest's own work.
  }
}

/** @returns true only when `deck` is, field for field, the last copy opened */
export function isUnchangedCopy(deck: Deck): boolean {
  try {
    return (
      window.localStorage.getItem(OPENED_COPY_STORAGE_KEY) ===
      serializeGuestDeck(deck)
    );
  } catch {
    return false;
  }
}
