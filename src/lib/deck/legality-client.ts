/**
 * The browser's read of `GET /api/decks/[id]/legality` (I-42 slice 2): the server's verdict on the
 * deck as it is stored, from card data the server fetches.
 *
 * Deck building (client), called by `useDeckLegality`.
 *
 * @module deck/legality-client
 */
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { DeckLegalityVerdict } from "./legality";

/**
 * How long the check may run, in milliseconds. Longer than a deck read's: the server asks Scryfall
 * for the deck's cards in batches of 75, each with its own time limit, before it answers.
 */
const LEGALITY_CHECK_TIMEOUT_MS = 30_000;

/**
 * Reads the server's legality verdict for a stored deck.
 *
 * @param deckId - a deck the player owns; a guest deck has no stored row to judge
 * @param signal - aborts the request once its answer is no longer wanted
 * @returns the verdict, dated with the time the server fetched the card data
 * @throws DeckApiError when the server refuses or cannot reach the card data; the fetch's own
 *   error when no answer comes. There is then no verdict: never read a failure as legal.
 */
export async function fetchDeckLegality(
  deckId: string,
  signal: AbortSignal
): Promise<DeckLegalityVerdict> {
  const response = await fetch(`/api/decks/${deckId}/legality`, {
    signal: AbortSignal.any([
      signal,
      AbortSignal.timeout(LEGALITY_CHECK_TIMEOUT_MS),
    ]),
  });
  if (!response.ok) {
    throw new DeckApiError("fetchDeckLegality", response.status);
  }
  return response.json();
}
