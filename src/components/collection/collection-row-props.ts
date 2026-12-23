/**
 * What the collection page hands to one owned row, in the grid and in the list.
 *
 * Collection context, page UI.
 *
 * @module components/collection/collection-row-props
 */
import type { CollectionCard } from "@/lib/collection/types";

/** One owned row and the page's edits of it. */
export interface CollectionRowProps {
  readonly card: CollectionCard;
  readonly onRemove: (card: CollectionCard) => void;
  readonly onQuantityChange: (card: CollectionCard, qty: number) => void;
  readonly onOpenPrintings: (card: CollectionCard) => void;
}
