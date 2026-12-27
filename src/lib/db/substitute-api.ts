/**
 * Browser client of `POST /api/decks/[id]/completion/substitute` (I-76 slice 10).
 *
 * Deck building.
 *
 * @module db/substitute-api
 */
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { SubstituteAnswer } from "@/lib/deck/substitute-answer";

/** Longest wait: a first read of a collection can cost ten Scryfall requests. */
const TIMEOUT_MS = 45_000;

/**
 * Asks which owned cards could take the place of one card of the main deck. It writes nothing.
 *
 * @throws {DeckApiError} when the route refuses or fails; 404 when the row is not in the main deck
 */
export async function askForSubstitutes(
  deckId: string,
  cardId: string
): Promise<SubstituteAnswer> {
  const response = await fetch(
    `/api/decks/${encodeURIComponent(deckId)}/completion/substitute`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }
  );
  if (!response.ok) {
    throw new DeckApiError("askForSubstitutes", response.status);
  }
  return response.json();
}
