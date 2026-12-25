"use client";
/**
 * The open deck's totals in dollars and in euros, read from Scryfall (I-96).
 *
 * Deck building, browser side. The deck you play (`playedDeckCards`, as the
 * stored total counts it) is looked up by printing, 75 per request, and the
 * answer is kept for a day, as Scryfall syncs its prices every 24 hours
 * (docs/product/specs/i32-seller-handoff-and-affiliate-carts.md, "Price data").
 * Nothing is written to the deck.
 *
 * @module hooks/useScryfallTotals
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchCardsByIdInBatches } from "@/lib/deck/batch-fetch";
import { playedDeckCards } from "@/lib/deck/played-deck-cards";
import {
  scryfallTotals,
  type ScryfallTotals,
} from "@/lib/deck/scryfall-totals";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import { STALE_TIME_24H } from "@/lib/query/stale-times";
import { isScryfallId } from "@/lib/scryfall/scryfall-id";
import { compareCodeUnits } from "@/lib/text/code-unit-order";

/** Where the read of the deck's printings stands. */
export type ScryfallTotalsState =
  | { readonly status: "loading" }
  | { readonly status: "failed"; readonly retry: () => void }
  | {
      readonly status: "ready";
      readonly totals: ScryfallTotals;
      /** When Scryfall answered. */
      readonly readAt: Date;
    };

const NO_CARDS: readonly DeckCard[] = [];

/**
 * The rows' printings, each once. A stored value that is not a Scryfall id
 * names no printing: it is not sent, and its row has no amount.
 */
function printingIdsOf(rows: readonly DeckCard[]): readonly string[] {
  const ids = new Set<string>();
  for (const { scryfallId } of rows) {
    if (scryfallId && isScryfallId(scryfallId)) {
      ids.add(scryfallId.toLowerCase());
    }
  }
  return [...ids];
}

/**
 * Reads the open deck's printings when the component that calls it mounts.
 *
 * A change of quantity reuses the answer; a new printing reads the deck again.
 * Offline, the read fails at once (`networkMode: "always"`) instead of waiting
 * without a word. A failed read is not repeated by itself: the player asks.
 *
 * @returns `loading`, `failed` with a retry, or the totals and their date
 */
export function useScryfallTotals(): ScryfallTotalsState {
  const deck = useDeckStore((state) => state.getActiveDeck());
  const rows = useMemo(() => (deck ? playedDeckCards(deck) : NO_CARDS), [deck]);
  const ids = useMemo(() => printingIdsOf(rows), [rows]);
  const query = useQuery({
    // Sorted, so the same printings in another order reuse the answer. Not by
    // `localeCompare`: a cache key must not depend on the device's language.
    queryKey: ["scryfall", "deck-prices", ...ids.toSorted(compareCodeUnits)],
    queryFn: () => fetchCardsByIdInBatches(ids),
    staleTime: STALE_TIME_24H,
    gcTime: STALE_TIME_24H,
    retry: false,
    networkMode: "always",
  });
  const totals = useMemo(
    () => (query.data ? scryfallTotals(rows, query.data) : null),
    [rows, query.data]
  );

  if (totals) {
    return { status: "ready", totals, readAt: new Date(query.dataUpdatedAt) };
  }
  if (query.isFetching) return { status: "loading" };
  return { status: "failed", retry: () => void query.refetch() };
}
