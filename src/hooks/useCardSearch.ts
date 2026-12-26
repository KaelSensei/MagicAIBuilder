"use client";
/**
 * The TanStack Query hook behind the builder's card search: one Scryfall
 * search page per query, cached for five minutes.
 *
 * Card catalog context, browser side. `useCardSearchResults` composes it with
 * the "Collection only" filter; the request itself goes through the Scryfall
 * client's queue (`lib/scryfall/client`). A failed search is sent again only
 * when the failure can pass (`lib/scryfall/search-retry`). A name that finds no card is then read
 * as a name printed in the page's language (`lib/scryfall/printed-name-search`, I-11).
 *
 * @module hooks/useCardSearch
 */
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { searchCards } from "@/lib/scryfall/client";
import { toScryfallLang } from "@/lib/scryfall/localized";
import { retrySearchFailure } from "@/lib/scryfall/search-retry";
import { STALE_TIME_5MIN } from "@/lib/query/stale-times";

/** Shortest query, once trimmed, that a search hook sends to Scryfall. */
export const MIN_SEARCH_QUERY_LENGTH = 2;

/** Whether a query looks for a name, in no language the player chose. */
function looksForName(query: string): boolean {
  return query.includes("name:/") && !/\blang(uage)?:/.test(query);
}

/**
 * Searches cards with TanStack Query, cached for five minutes. A search
 * Scryfall rejected fails at once; an outage, a 429 or a network failure is
 * sent again up to twice. An English name costs one search; a name that finds
 * nothing costs two more at most, and none on the English site.
 */
export function useCardSearch(query: string) {
  const lang = toScryfallLang(useLocale());
  return useQuery({
    queryKey: ["scryfall", "search", query, lang],
    queryFn: async (context) => {
      const page = await searchCards(query);
      if (page.data.length > 0 || lang === "en" || !looksForName(query)) {
        return page;
      }
      const { searchPrintedName } =
        await import("@/lib/scryfall/printed-name-search");
      // Read only here: a query that reads its signal is cancelled when the player types on.
      return searchPrintedName(query, lang, context.signal);
    },
    enabled: query.trim().length >= MIN_SEARCH_QUERY_LENGTH,
    staleTime: STALE_TIME_5MIN,
    retry: retrySearchFailure,
  });
}
