/**
 * Whether the guest's sample is still exactly as it was opened.
 *
 * Identity (first run). The proof is a copy: the deck is kept, as the browser
 * stores it, when a sample opens, and compared whole later. Any difference, or
 * a missing copy, reads as changed, so a doubt never costs a guest an edit.
 *
 * @module onboarding/unchanged-sample
 */
import { serializeGuestDeck } from "@/lib/deck/guest-deck";
import type { Deck } from "@/lib/deck/types";

const OPENED_SAMPLE_STORAGE_KEY = "magic-ai-builder:guest-sample-opened:v1";

/** Keeps what `sample` holds as it opens. Without storage, it will read as changed. */
export function rememberOpenedSample(sample: Deck): void {
  try {
    window.localStorage.setItem(
      OPENED_SAMPLE_STORAGE_KEY,
      serializeGuestDeck(sample)
    );
  } catch {
    // No copy, no proof: the sample is then treated as the guest's own work.
  }
}

/** @returns true only when `deck` is, field for field, the last sample opened */
export function isUnchangedSample(deck: Deck): boolean {
  try {
    return (
      window.localStorage.getItem(OPENED_SAMPLE_STORAGE_KEY) ===
      serializeGuestDeck(deck)
    );
  } catch {
    return false;
  }
}
