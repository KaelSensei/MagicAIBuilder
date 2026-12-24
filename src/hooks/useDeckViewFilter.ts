"use client";
/**
 * The in-deck filter of one open editor (I-37 slice 6): what the player asked
 * to see, and which cards of the deck pass, whatever their zone.
 *
 * @module hooks/useDeckViewFilter
 */
import { useMemo } from "react";
import { useLocalizedDeckLookup } from "@/components/card/LocalizedDeckTextContext";
import type { DeckFilterState } from "@/hooks/useDeckFilterState";
import {
  copiesByName,
  deckFilterMatcher,
  filterReadIn,
  hiddenAdditions,
  isDeckFilterOn,
  NO_DECK_FILTER,
  type DeckCardMatcher,
  type DeckViewFilter,
} from "@/lib/deck/deck-view-filter";
import type { Deck, DeckCard, DeckZone } from "@/lib/deck/types";

/** The filter, what it keeps, and the way to change it. */
export interface DeckFilterControl {
  readonly filter: DeckViewFilter;
  /** Whether the filter asks for anything. */
  readonly isOn: boolean;
  /** Whether a card passes; every card does while the filter is off. */
  readonly matches: DeckCardMatcher;
  /**
   * English names of the cards that joined the zone on screen since the filter
   * last changed, and that it hides.
   */
  readonly hiddenAdditions: readonly string[];
  readonly setFilter: (filter: DeckViewFilter) => void;
}

/**
 * The filter of the editor that calls it, off for each deck it opens. It reads
 * the names and texts the rows show, so it runs under their
 * `LocalizedDeckTextProvider`.
 *
 * @param deck - the open deck
 * @param content - its rows, every zone, and the zone on screen
 * @param state - where the filter is kept
 */
export function useDeckViewFilter(
  { id: deckId, format }: Pick<Deck, "id" | "format">,
  { cards, zone }: { readonly cards: readonly DeckCard[]; readonly zone: DeckZone },
  { session: stored, setSession }: DeckFilterState
): DeckFilterControl {
  const session = stored?.deckId === deckId ? stored : null;
  const asked = session?.filter ?? NO_DECK_FILTER;
  const filter = useMemo(() => filterReadIn(format, asked), [format, asked]);
  const inZone = (rows: readonly DeckCard[]) =>
    rows.filter((card) => card.zone === zone);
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
      ? hiddenAdditions(
          copiesByName(inZone(session.known)),
          inZone(cards),
          matches
        )
      : [],
    setFilter: (next) => setSession({ deckId, filter: next, known: cards }),
  };
}
