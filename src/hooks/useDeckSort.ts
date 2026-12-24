"use client";
/**
 * The deck's sort, and the press that changes it: the same one from the
 * toolbar's buttons and from the Table view's column headings.
 *
 * Deck building (ui). The deck store holds the sort and this browser remembers it.
 *
 * @module hooks/useDeckSort
 */
import type { SortDirection, SortField } from "@/lib/deck/sort";
import { useDeckStore } from "@/lib/deck/store";

/** What the deck is sorted by, and the way to change it. */
export interface DeckSort {
  readonly sortField: SortField;
  readonly sortDirection: SortDirection;
  /** Sorts by a field; the field already chosen turns the order round. */
  readonly sortBy: (field: SortField) => void;
}

/** Reads and changes the deck store's sort. */
export function useDeckSort(): DeckSort {
  const sortField = useDeckStore((s) => s.sortField);
  const sortDirection = useDeckStore((s) => s.sortDirection);
  const setSortField = useDeckStore((s) => s.setSortField);
  const setSortDirection = useDeckStore((s) => s.setSortDirection);
  return {
    sortField,
    sortDirection,
    sortBy: (field) => {
      if (field === sortField) {
        setSortDirection(sortDirection === "asc" ? "desc" : "asc");
      } else {
        setSortField(field);
      }
    },
  };
}
