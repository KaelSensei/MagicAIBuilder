"use client";
/**
 * The add dialog's card search: one Scryfall search per pause in the typing,
 * which tells "it failed" from "it found nothing" (I-06 AC-06-04). Both used
 * to leave an empty list.
 *
 * Collection context, client hook. Only the newest search may answer: typing
 * again, picking a card or closing the dialog forgets the one on its way.
 *
 * @module hooks/useCollectionCardSearch
 */
import { useCallback, useRef, useState } from "react";
import { searchCards } from "@/lib/scryfall/client";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** Pause in the typing before a search is sent, in milliseconds. */
const TYPING_PAUSE_MS = 400;
/** Shortest text worth a search. */
const MIN_QUERY_LENGTH = 2;
/** Cards the dialog lists. */
const MAX_RESULTS = 10;

/** `found` may come with no result: the search ran and no card matches. */
type SearchPhase = "idle" | "searching" | "found" | "failed";

/**
 * @returns the field's text and the search's state, with `type` for each
 *   change of the field, `retry` to send a failed search again, and `settle`
 *   to show a text without searching it
 */
export function useCollectionCardSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<readonly ScryfallCard[]>([]);
  const [phase, setPhase] = useState<SearchPhase>("idle");
  const typingPause = useRef<ReturnType<typeof setTimeout> | null>(null);
  const newestSearch = useRef(0);

  /** Forgets the search that waits or is on its way. */
  const forgetSearch = useCallback(() => {
    if (typingPause.current) clearTimeout(typingPause.current);
    newestSearch.current += 1;
    setPhase("idle");
  }, []);

  const run = useCallback(async (text: string) => {
    newestSearch.current += 1;
    const search = newestSearch.current;
    const isNewest = () => search === newestSearch.current;
    setPhase("searching");
    try {
      const { data } = await searchCards(text);
      if (!isNewest()) return;
      setResults(data.slice(0, MAX_RESULTS));
      setPhase("found");
    } catch {
      if (!isNewest()) return;
      setResults([]);
      setPhase("failed");
    }
  }, []);

  const settle = useCallback(
    (text: string) => {
      forgetSearch();
      setQuery(text);
      setResults([]);
    },
    [forgetSearch]
  );

  const type = useCallback(
    (text: string) => {
      if (text.trim().length < MIN_QUERY_LENGTH) {
        settle(text);
        return;
      }
      forgetSearch();
      setQuery(text);
      typingPause.current = setTimeout(() => void run(text), TYPING_PAUSE_MS);
    },
    [forgetSearch, run, settle]
  );

  const retry = useCallback(() => void run(query), [run, query]);

  return { query, results, phase, type, retry, settle };
}
