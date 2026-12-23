"use client";
/**
 * What My Decks (`/decks`) is narrowed to: the folder, the search, the traits
 * and the cards, and the two ways to take them off (I-01, the library filter
 * line of `docs/product/specs/i01-deck-editor-workflow.md`).
 *
 * Deck-building context, browser side. The choices last as long as the page is
 * open; only the view and the sort are remembered (`useDecksListingPreferences`).
 * Not responsible for applying them (`deck-trait-filter.ts`, `deck-listing.ts`,
 * `library-card-filter.ts`).
 *
 * @module hooks/useLibraryFilters
 */
import { useCallback, useState } from "react";
import type { DeckCardFilter } from "@/lib/deck/deck-card-filter";
import {
  NO_TRAIT_FILTER,
  traitConditionCount,
  type DeckTraitFilter,
} from "@/lib/deck/deck-trait-filter";
import { NO_CARD_FILTER } from "@/lib/deck/library-card-filter";

/** The folder tab that lists the decks of every folder. */
const EVERY_FOLDER = "all";

/** The current choices, their setters, and how to lift them. */
export interface LibraryFilters {
  /** A folder's id, `""` for the unfiled decks, `"all"` for every deck. */
  readonly folderFilter: string;
  readonly setFolderFilter: (folderId: string) => void;
  readonly query: string;
  readonly setQuery: (query: string) => void;
  readonly traitFilter: DeckTraitFilter;
  readonly setTraitFilter: (filter: DeckTraitFilter) => void;
  readonly cardFilter: DeckCardFilter;
  readonly setCardFilter: (filter: DeckCardFilter) => void;
  /** How many conditions the Filter panel holds: its traits and its cards. */
  readonly conditionCount: number;
  /** Empties the Filter panel; the folder and the search stay. */
  readonly clearFilters: () => void;
  /** Lists every deck again: the panel, the folder and the search. */
  readonly showEveryDeck: () => void;
}

/** The filters of My Decks, none set at first. */
export function useLibraryFilters(): LibraryFilters {
  const [folderFilter, setFolderFilter] = useState(EVERY_FOLDER);
  const [query, setQuery] = useState("");
  const [traitFilter, setTraitFilter] = useState(NO_TRAIT_FILTER);
  const [cardFilter, setCardFilter] = useState(NO_CARD_FILTER);

  const clearFilters = useCallback(() => {
    setTraitFilter(NO_TRAIT_FILTER);
    setCardFilter(NO_CARD_FILTER);
  }, []);
  const showEveryDeck = useCallback(() => {
    clearFilters();
    setFolderFilter(EVERY_FOLDER);
    setQuery("");
  }, [clearFilters]);

  return {
    folderFilter,
    setFolderFilter,
    query,
    setQuery,
    traitFilter,
    setTraitFilter,
    cardFilter,
    setCardFilter,
    conditionCount:
      traitConditionCount(traitFilter) +
      cardFilter.all.length +
      cardFilter.none.length,
    clearFilters,
    showEveryDeck,
  };
}
