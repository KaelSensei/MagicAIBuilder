/**
 * One read of printings from Scryfall, cached for a day by the printings asked for (I-96).
 *
 * Deck building, browser side. Scryfall syncs its prices every 24 hours
 * (docs/product/specs/i32-seller-handoff-and-affiliate-carts.md, "Price data").
 *
 * @module deck/printings-query
 */
import { queryOptions } from "@tanstack/react-query";
import { fetchCardsByIdInBatches } from "@/lib/deck/batch-fetch";
import type { DeckCard } from "@/lib/deck/types";
import { STALE_TIME_24H } from "@/lib/query/stale-times";
import { isScryfallId } from "@/lib/scryfall/scryfall-id";
import { compareCodeUnits } from "@/lib/text/code-unit-order";

/** What the key of every read of printings starts with. */
export const PRINTINGS_KEY = ["scryfall", "deck-prices"] as const;

/**
 * The rows' printings, each once. A stored value that is not a Scryfall id
 * names no printing: it is not sent, and its row has no amount.
 */
export function printingIdsOf(
  rows: readonly Pick<DeckCard, "scryfallId">[]
): readonly string[] {
  const ids = new Set<string>();
  for (const { scryfallId } of rows) {
    if (scryfallId && isScryfallId(scryfallId)) {
      ids.add(scryfallId.toLowerCase());
    }
  }
  return [...ids];
}

/**
 * The query that reads these printings. Offline, it fails at once (`networkMode: "always"`)
 * instead of waiting without a word. A failed read is not repeated by itself: the player asks.
 */
export const printingsQuery = (ids: readonly string[]) =>
  queryOptions({
    // Sorted, so the same printings in another order reuse the answer. Not by
    // `localeCompare`: a cache key must not depend on the device's language.
    queryKey: [...PRINTINGS_KEY, ...ids.toSorted(compareCodeUnits)],
    queryFn: () => fetchCardsByIdInBatches(ids),
    staleTime: STALE_TIME_24H,
    gcTime: STALE_TIME_24H,
    retry: false,
    networkMode: "always",
  });
