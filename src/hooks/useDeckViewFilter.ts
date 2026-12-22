"use client";
/**
 * The in-deck filter of one open editor (I-37 slice 6): what the player asked
 * to see, and which cards of the main deck pass.
 *
 * The filter lives in memory only. A deck that opened with cards missing would
 * read as lost cards, so no filter is ever stored.
 *
 * @module hooks/useDeckViewFilter
 */
import { useMemo, useState } from "react";
import { useLocalizedDeckLookup } from "@/components/card/LocalizedDeckTextContext";
import {
  copiesByName,
  deckFilterMatcher,
  hiddenAdditions,
  isDeckFilterOn,
  NO_DECK_FILTER,
  type DeckCardMatcher,
  type DeckViewFilter,
} from "@/lib/deck/deck-view-filter";
import type { DeckCard } from "@/lib/deck/types";

/** The filter, what it keeps, and the way to change it. */
export interface DeckFilterControl {
  readonly filter: DeckViewFilter;
  /** Whether the filter asks for anything. */
  readonly isOn: boolean;
  /** Whether a card passes; every card does while the filter is off. */
  readonly matches: DeckCardMatcher;
  /** English names of the cards added since the filter last changed that it hides. */
  readonly hiddenAdditions: readonly string[];
  readonly setFilter: (filter: DeckViewFilter) => void;
}

/** A filter, its deck, and that deck's copies by name when the player set it. */
interface FilterSession {
  readonly deckId: string;
  readonly filter: DeckViewFilter;
  readonly known: ReadonlyMap<string, number>;
}

/**
 * The filter of the editor that calls it, off for each deck it opens. It reads
 * the names and texts the rows show, so it runs under their
 * `LocalizedDeckTextProvider`.
 *
 * @param deckId - the open deck
 * @param mainCards - the main deck's rows
 */
export function useDeckViewFilter(
  deckId: string,
  mainCards: readonly DeckCard[]
): DeckFilterControl {
  const [stored, setSession] = useState<FilterSession | null>(null);
  const session = stored?.deckId === deckId ? stored : null;
  const filter = session?.filter ?? NO_DECK_FILTER;
  const translationOf = useLocalizedDeckLookup();
  const matches = useMemo(
    () => deckFilterMatcher(filter, translationOf),
    [filter, translationOf]
  );
  return {
    filter,
    isOn: isDeckFilterOn(filter),
    matches,
    hiddenAdditions: session
      ? hiddenAdditions(session.known, mainCards, matches)
      : [],
    setFilter: (next) =>
      setSession({ deckId, filter: next, known: copiesByName(mainCards) }),
  };
}
