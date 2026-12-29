"use client";
/**
 * The player's decks but the open one, most recently updated first: those a card
 * can be sent to from the open deck, those quick add opens by name, and those a build can start
 * from.
 *
 * Deck-building context, client hook. It reads every page of `GET /api/decks`
 * through the deck client (`deck-library-read.ts`); when a page fails, the
 * decks that came back are offered and the missing ones are counted.
 *
 * @module hooks/useOtherDecks
 */
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchDecks, type ApiDeck } from "@/lib/db/deck-api";
import {
  readDeckLibrary,
  type DeckLibraryReading,
} from "@/lib/deck/deck-library-read";
import { DECK_LISTING_MAX_PAGE_SIZE } from "@/lib/deck/deck-listing-page-size";
import type { DeckFormat } from "@/lib/deck/formats";

/** Another deck of the player. */
export interface OtherDeckSummary {
  readonly id: string;
  readonly name: string;
  readonly format: DeckFormat;
}

/** The listing without the open deck, the most recently updated first. */
function otherDecksByLatest(
  decks: readonly ApiDeck[],
  openDeckId: string | null
): readonly OtherDeckSummary[] {
  return decks
    .filter((deck) => deck.id !== openDeckId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(({ id, name, format }) => ({ id, name, format }));
}

/** Every deck of the player, or those of the pages that came back. */
function readPlayerDecks(): Promise<DeckLibraryReading<ApiDeck>> {
  return readDeckLibrary((page) =>
    fetchDecks(page, DECK_LISTING_MAX_PAGE_SIZE)
  );
}

/** How many of the player's decks the reading did not bring back. */
function missingDeckCount(reading: DeckLibraryReading<ApiDeck>): number {
  if (reading.kind === "whole") return 0;
  return Math.max(0, reading.total - reading.decks.length);
}

/** When the listing is read. Left out, once, then again after five minutes. */
export interface OtherDecksReading {
  /** False while nothing should be read, for a closed palette or a guest. */
  readonly enabled?: boolean;
  /** How long, in milliseconds, a held listing is used without a new read. */
  readonly staleTime?: number;
}

/**
 * Lists the player's other decks.
 *
 * @param openDeckId - the deck open in the editor, left out of the list; `null` lists them all
 * @param reading - whether and how often the listing is read
 * @returns the decks once read; how many could not be read, 0 when the list is
 *   complete; the load state; and `retry`, which reads the listing again
 */
export function useOtherDecks(
  openDeckId: string | null,
  reading: OtherDecksReading = {}
) {
  const query = useQuery({
    queryKey: ["decks", "other-deck-picker"],
    queryFn: readPlayerDecks,
    ...reading,
  });
  const decks = useMemo(
    () => (query.data ? otherDecksByLatest(query.data.decks, openDeckId) : []),
    [query.data, openDeckId]
  );
  return {
    decks,
    missingCount: query.data ? missingDeckCount(query.data) : 0,
    isLoading: query.isPending,
    isError: query.isError,
    retry: () => void query.refetch(),
  };
}
