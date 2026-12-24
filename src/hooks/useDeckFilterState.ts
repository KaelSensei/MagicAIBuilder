"use client";
/**
 * Where the in-deck filter of one open deck is kept (I-37 slice 6).
 *
 * The builder page holds it above the editor, so that a figure of the
 * statistics can set it (requirement 10.2); an editor on its own holds its own.
 * It lives in memory only: a deck that opened with cards missing would read as
 * lost cards, so no filter is ever stored.
 *
 * @module hooks/useDeckFilterState
 */
import { useCallback, useRef, useState } from "react";
import type { DeckViewFilter } from "@/lib/deck/deck-view-filter";
import type { DeckCard } from "@/lib/deck/types";

/** A filter, its deck, and that deck's rows when the player set it. */
export interface FilterSession {
  readonly deckId: string;
  readonly filter: DeckViewFilter;
  /** The rows of every zone. */
  readonly known: readonly DeckCard[];
}

/** The filter's state, and the focus a press outside the editor hands to it. */
export interface DeckFilterState {
  /** The last filter the player set, whatever its deck; null before the first. */
  readonly session: FilterSession | null;
  /** Sets the filter from the editor's own controls, which keep the focus. */
  readonly setSession: (session: FilterSession) => void;
  /** Sets the filter from outside the editor: its first chip is to take the focus. */
  readonly openSession: (session: FilterSession) => void;
  /**
   * Whether the first chip is to take the focus now. It answers true once per
   * `openSession`, so a filter bar that comes back later leaves the focus alone.
   */
  readonly takeFocusRequest: () => boolean;
}

/** The state of the filter, off until the player sets one. */
export function useDeckFilterState(): DeckFilterState {
  const [stored, setStored] = useState<FilterSession | null>(null);
  const isFocusWanted = useRef(false);
  const setSession = useCallback((next: FilterSession) => {
    isFocusWanted.current = false;
    setStored(next);
  }, []);
  const openSession = useCallback((next: FilterSession) => {
    isFocusWanted.current = true;
    setStored(next);
  }, []);
  const takeFocusRequest = useCallback(() => {
    const isWanted = isFocusWanted.current;
    isFocusWanted.current = false;
    return isWanted;
  }, []);
  return { session: stored, setSession, openSession, takeFocusRequest };
}
