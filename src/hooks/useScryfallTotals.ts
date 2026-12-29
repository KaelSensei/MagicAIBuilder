"use client";
/**
 * The open deck's totals in dollars and in euros, read from Scryfall (I-96).
 *
 * Deck building, browser side. The deck you play (`playedDeckCards`, as the
 * stored total counts it) is looked up by printing, 75 per request, and the
 * answer is kept for a day (`printingsQuery`).
 * Nothing is written to the deck.
 *
 * @module hooks/useScryfallTotals
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { playedDeckCards } from "@/lib/deck/played-deck-cards";
import type { CurrencyTotals } from "@/lib/deck/price-breakdown";
import { printingIdsOf, printingsQuery } from "@/lib/deck/printings-query";
import { scryfallTotals } from "@/lib/deck/scryfall-totals";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";

/** Where the read of the deck's printings stands. */
export type ScryfallTotalsState =
  | { readonly status: "loading" }
  | { readonly status: "failed"; readonly retry: () => void }
  | {
      readonly status: "ready";
      readonly totals: CurrencyTotals;
      /** When Scryfall answered. */
      readonly readAt: Date;
    };

const NO_CARDS: readonly DeckCard[] = [];

/**
 * Reads the open deck's printings when the component that calls it mounts.
 *
 * A change of quantity reuses the answer; a new printing reads the deck again.
 * Offline, the read fails at once, and a failed read waits for the player.
 *
 * @returns `loading`, `failed` with a retry, or the totals and their date
 */
export function useScryfallTotals(): ScryfallTotalsState {
  const deck = useDeckStore((state) => state.getActiveDeck());
  const rows = useMemo(() => (deck ? playedDeckCards(deck) : NO_CARDS), [deck]);
  const ids = useMemo(() => printingIdsOf(rows), [rows]);
  const query = useQuery(printingsQuery(ids));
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
