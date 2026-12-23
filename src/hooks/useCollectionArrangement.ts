"use client";
/**
 * The collection's rows in the order the player asked for, held in place while
 * the player edits them (`collection/collection-view`).
 *
 * Collection context, client hook.
 *
 * @module hooks/useCollectionArrangement
 */
import { useMemo, useState } from "react";
import {
  arrangeCollection,
  arrangedRows,
  knowsEveryRow,
  type CollectionView,
} from "@/lib/collection/collection-view";
import type { CollectionCard } from "@/lib/collection/types";

/**
 * Arranges the rows when the view changes or a row is added, and only then.
 *
 * @param rows - every owned row; the same list until one of them changes
 * @param view - the same object until the player asks for something else
 * @returns the rows the view shows, in its order, as they are now
 */
export function useCollectionArrangement(
  rows: readonly CollectionCard[],
  view: CollectionView
): readonly CollectionCard[] {
  const arrange = () => ({
    view,
    arrangement: arrangeCollection(rows, view),
  });
  const [held, setHeld] = useState(arrange);
  let current = held;
  if (held.view !== view || !knowsEveryRow(held.arrangement, rows)) {
    current = arrange();
    setHeld(current);
  }
  const { arrangement } = current;
  return useMemo(() => arrangedRows(arrangement, rows), [arrangement, rows]);
}
