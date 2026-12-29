/**
 * Keeps the search rows of decks in step with the decks.
 *
 * Community context, I-75 slice 1. Every write of a deck ends with this, in its own transaction
 * (requirement 6.1): both are stored or neither, so a deck made private never stays in search, and
 * a sync that fails fails the save. `deck-writes.test.ts` fails when a write path does not call it.
 *
 * @module community/deck-search/sync-public-deck-search
 */
import { publicDeckSearchRow } from "./public-deck-search-row";
import type { PublicDeckSearchStore } from "./public-deck-search-store";

/**
 * Gives each deck the row it should have now, or none.
 *
 * The caller has written the decks, or holds their rows, in the transaction `store` runs on; else
 * another write could land between the read and the row.
 *
 * @param deckIds - the decks written; one that is gone loses its row
 * @param now - the listing day of a deck that enters search with this write
 */
export async function syncPublicDeckSearch(
  store: PublicDeckSearchStore,
  deckIds: readonly string[],
  now: Date
): Promise<void> {
  const decks = await store.readDecks(deckIds);
  const rows = decks.flatMap((deck) => publicDeckSearchRow(deck) ?? []);
  const listed = new Set(rows.map(({ deckId }) => deckId));
  const unlisted = deckIds.filter((deckId) => !listed.has(deckId));
  if (unlisted.length > 0) await store.remove(unlisted);
  if (rows.length > 0) await store.save(rows, now);
}
