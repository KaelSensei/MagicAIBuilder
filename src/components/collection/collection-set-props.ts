/**
 * What the collection page hands to its set filter, the control and the list it
 * opens. On its own, so that the list does not import the control that loads it.
 *
 * Collection context, page UI.
 *
 * @module components/collection/collection-set-props
 */
import type { ChosenSet } from "@/lib/collection/collection-sets";
import type { CollectionCard } from "@/lib/collection/types";

/** The cards owned, the set shown, and how to change it. */
export interface CollectionSetFilterProps {
  /** Every owned row. */
  readonly rows: readonly CollectionCard[];
  /** The set shown alone, or `null` for every set. */
  readonly chosen: ChosenSet | null;
  /** Keeps its identity between renders. */
  readonly onChoose: (set: ChosenSet | null) => void;
}
