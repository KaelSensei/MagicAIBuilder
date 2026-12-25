/**
 * The browser client of `POST /api/combos`: one lookup of the whole deck.
 *
 * `useCombos` calls it, and the panel and bracket scoring read the result.
 * Zod parses the route's answer at the boundary (ADR 0003), in
 * `combo-lookup-response.ts`. That reader arrives in a chunk of its own beside
 * the answer, so the builder's first load holds no Zod (I-71 slice 7).
 *
 * @module combos/client/api
 */
import type { Combo } from "@/modules/combos/domain/combo";
import type { DeckComboQuery } from "@/modules/combos/domain/deck-query";

/** Longest wait for the deck's combo lookup; the route itself gives up on Spellbook sooner. */
export const COMBO_FETCH_TIMEOUT_MS = 15_000;

/**
 * Looks the whole deck up in one request to `POST /api/combos`.
 *
 * A failed lookup rejects instead of resolving to an empty list: "no known
 * combos" is a finding, and a check that never ran must not be shown as one.
 *
 * @param query - the commanders and main-deck card names to check
 * @returns the combos the deck can assemble, infinite ones first
 * @throws when the route answers with an error, times out, or sends an unexpected shape, and when
 *   the reader's code does not load
 */
export async function fetchCombosForDeck(
  query: DeckComboQuery
): Promise<Combo[]> {
  // Side by side, so the reader's chunk adds no wait to a lookup that is slower than it.
  const [answer, { readComboLookupResponse }] = await Promise.all([
    requestCombos(query),
    import("@/modules/combos/client/combo-lookup-response"),
  ]);
  return readComboLookupResponse(answer);
}

/** The route's answer, unread; rejects on an HTTP error or a timeout. */
async function requestCombos(query: DeckComboQuery): Promise<unknown> {
  const response = await fetch("/api/combos", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(query),
    signal: AbortSignal.timeout(COMBO_FETCH_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Combo lookup failed with HTTP ${response.status}`);
  }
  return response.json();
}
