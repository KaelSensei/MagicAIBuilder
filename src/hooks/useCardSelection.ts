"use client";
/**
 * The cards a player ticked in one zone of the deck editor, to move or remove
 * them together (I-37 requirement 5.1).
 *
 * Deck building (ui state). The selection lives in memory only and belongs to
 * the component that calls the hook. Its rules are `lib/deck/card-selection`'s.
 *
 * @module hooks/useCardSelection
 */
import { useState } from "react";
import {
  NO_CARD_SELECTED,
  withCardToggled,
  withinCards,
  withRangeTo,
} from "@/lib/deck/card-selection";

/** The ticked cards, and the ways to change them. */
export interface CardSelectionControl {
  /** The ids of the ticked cards, all of them in the list. */
  readonly ids: ReadonlySet<string>;
  /**
   * Ticks or unticks a card.
   *
   * @param extend - acts on every card from the last one pressed to this one
   */
  readonly toggle: (cardId: string, extend: boolean) => void;
  readonly selectAll: () => void;
  readonly clear: () => void;
}

/**
 * The selection of one zone, empty when the component mounts.
 *
 * @param cardIds - the cards that can be ticked; one that leaves the list
 *   leaves the selection
 * @param order - the cards a range runs over, in the order the player reads
 *   them; every card of the list when omitted
 */
export function useCardSelection(
  cardIds: readonly string[],
  order: readonly string[] = cardIds
): CardSelectionControl {
  const [stored, setSelection] = useState(NO_CARD_SELECTED);
  const selection = withinCards(stored, cardIds);
  // Dropped for good, not only from view: a card that comes back is not ticked.
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  // (read 2026-12-23)
  if (selection !== stored) setSelection(selection);

  return {
    ids: selection.ids,
    toggle: (cardId, extend) =>
      setSelection((current) =>
        extend
          ? withRangeTo(current, cardId, order)
          : withCardToggled(current, cardId)
      ),
    selectAll: () =>
      setSelection({ ids: new Set(cardIds), lastPressed: null }),
    clear: () => setSelection(NO_CARD_SELECTED),
  };
}
