/**
 * What the collection page hands to one owned row, in the grid and in the list.
 *
 * Collection context, page UI.
 *
 * @module components/collection/collection-row-props
 */
import type { CollectionSortKey } from "@/lib/collection/collection-view";
import type { CollectionCard } from "@/lib/collection/types";

/** The page's edits of one owned row. Each keeps its identity, so an unchanged row is not drawn again. */
export interface CollectionRowActions {
  readonly onRemove: (card: CollectionCard) => void;
  readonly onQuantityChange: (card: CollectionCard, qty: number) => void;
  readonly onOpenPrintings: (card: CollectionCard) => void;
}

/** One owned row, its edits, and what the rows are ordered by, whose figure it shows. */
export interface CollectionRowProps extends CollectionRowActions {
  readonly card: CollectionCard;
  readonly orderedBy: CollectionSortKey;
}
