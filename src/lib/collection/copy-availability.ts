/**
 * How many owned copies of a printing are free, and how many sit in other
 * decks (I-16 slice 6).
 *
 * Collection context, pure. It reads one row of the commitment index
 * (slice 4). Copies in the open deck are not "in other decks". A printing
 * the index does not hold is absent: this does not invent "0 of 0".
 *
 * Not responsible for ranking decks or changing ownership.
 *
 * @module collection/copy-availability
 */
import type { PrintingCommitment } from "./commitment-index";

/** Free and committed copies of one printing, from the player's point of view. */
export type CopyAvailability =
  | { readonly kind: "absent" }
  | {
      readonly kind: "counted";
      readonly owned: number;
      /** Copies owned and not committed to any deck. Never negative. */
      readonly free: number;
      /** Copies committed to decks other than the open one. */
      readonly inOtherDecks: number;
    };

/**
 * Read free and committed copies of one printing.
 *
 * @param printing - the index row, or undefined when the index has no row
 * @param currentDeckId - the open deck, or null when no deck is open
 * @returns the counts, or absent when there is no row
 */
export function copyAvailability(
  printing: PrintingCommitment | undefined,
  currentDeckId: string | null
): CopyAvailability {
  if (printing === undefined) return { kind: "absent" };
  let inOtherDecks = 0;
  for (const deck of printing.decks) {
    if (deck.deckId !== currentDeckId) inOtherDecks += deck.quantity;
  }
  return {
    kind: "counted",
    owned: printing.owned,
    free: printing.free,
    inOtherDecks,
  };
}
