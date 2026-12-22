"use client";
/**
 * How the player looks at My Decks (`/decks`), the grid or list view and the
 * sort, kept in this browser from one visit to the next.
 *
 * Deck-building context, browser side. The storage and its checks are in
 * `lib/deck/deck-listing.ts`.
 *
 * @module hooks/useDecksListingPreferences
 */
import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_DECKS_SORT,
  getStoredDecksSort,
  getStoredDecksViewMode,
  storeDecksSort,
  storeDecksViewMode,
  type DecksSort,
  type DecksViewMode,
} from "@/lib/deck/deck-listing";

/** The current view and sort, and the handlers that change and remember them. */
export interface DecksListingPreferences {
  readonly viewMode: DecksViewMode;
  readonly sort: DecksSort;
  readonly chooseViewMode: (mode: DecksViewMode) => void;
  readonly chooseSort: (sort: DecksSort) => void;
}

/**
 * The view and the sort of My Decks. The first render uses the defaults, as
 * the server's does; the stored choices apply right after hydration.
 */
export function useDecksListingPreferences(): DecksListingPreferences {
  const [viewMode, setViewMode] = useState<DecksViewMode>("grid");
  const [sort, setSort] = useState(DEFAULT_DECKS_SORT);

  useEffect(() => {
    const storedView = getStoredDecksViewMode();
    if (storedView) setViewMode(storedView);
    const storedSort = getStoredDecksSort();
    if (storedSort) setSort(storedSort);
  }, []);

  const chooseViewMode = useCallback((mode: DecksViewMode) => {
    setViewMode(mode);
    storeDecksViewMode(mode);
  }, []);

  const chooseSort = useCallback((chosen: DecksSort) => {
    setSort(chosen);
    storeDecksSort(chosen);
  }, []);

  return { viewMode, sort, chooseViewMode, chooseSort };
}
