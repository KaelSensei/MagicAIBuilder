"use client";
/**
 * The search behind the Theme panel's on-theme alternatives: Scryfall's pages
 * for one query, read as the player asks for them.
 *
 * Deck analysis, browser side (I-102 slice 4). Each page goes through the
 * Scryfall client, so through the shared cache and the request queue. Nothing
 * is sent until the player runs the query (requirement 4.1).
 *
 * @module hooks/useThemeAlternatives
 */
import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  themeAlternatives,
  type ThemeAlternative,
} from "@/lib/deck/theme-alternatives";
import type { DeckTheme } from "@/lib/deck/theme-match";
import type { RoleCategory } from "@/lib/deck/theme-role";
import { STALE_TIME_5MIN } from "@/lib/query/stale-times";
import { searchCards } from "@/lib/scryfall/client";

/** The search to run and how its cards are read. */
export interface ThemeAlternativesSearch {
  readonly query: string;
  readonly theme: DeckTheme;
  readonly category: RoleCategory;
  /** False until the player runs the query. */
  readonly hasRun: boolean;
}

/** Where the search stands. */
export interface ThemeAlternativesResult {
  /** The alternatives of the pages read, or `null` before the first page. */
  readonly found: readonly ThemeAlternative[] | null;
  readonly isSearching: boolean;
  /** Why the last page asked for did not come; `null` once one does. */
  readonly error: Error | null;
  readonly hasMore: boolean;
  /** Reads the next page, or the first again after it failed. */
  readonly readOn: () => void;
}

/**
 * Reads the on-theme alternatives of a query.
 *
 * A failed page is not sent again by itself: the player pressed a button for
 * it, the same button tries again, and the client has already asked both the
 * shared cache and Scryfall. Offline, the request is still made, so it fails
 * at once instead of waiting for the network in silence.
 */
export function useThemeAlternatives({
  query,
  theme,
  category,
  hasRun,
}: ThemeAlternativesSearch): ThemeAlternativesResult {
  const search = useInfiniteQuery({
    queryKey: ["scryfall", "search", "theme-alternatives", query],
    queryFn: ({ pageParam }) => searchCards(query, pageParam),
    initialPageParam: 1,
    getNextPageParam: (page, _pages, pageNumber) =>
      page.has_more ? pageNumber + 1 : undefined,
    enabled: hasRun,
    staleTime: STALE_TIME_5MIN,
    retry: false,
    networkMode: "always",
  });
  const { data, error, isFetching, hasNextPage, fetchNextPage, refetch } =
    search;
  const found = useMemo(
    () =>
      hasRun && data
        ? themeAlternatives(
            data.pages.flatMap((page) => page.data),
            theme,
            category
          )
        : null,
    [hasRun, data, theme, category]
  );
  return {
    found,
    isSearching: hasRun && isFetching,
    error: isFetching ? null : error,
    hasMore: hasNextPage,
    readOn: () => void (data ? fetchNextPage() : refetch()),
  };
}
