"use client";
/**
 * The cards a player ticked in one zone of the deck editor, to move or remove
 * them together (I-37 requirement 5.1).
 *
 * Deck building (ui state). The selection lives in memory only and belongs to
 * the component that calls the hook.
 *
 * @module hooks/useCardSelection
 */
import { useState } from "react";

/** The ticked cards, and the ways to change them. */
export interface CardSelectionControl {
  /** The ids of the ticked cards. */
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
 * @param cardIds - the zone's cards, in the order the player reads them
 */
export function useCardSelection(
  cardIds: readonly string[]
): CardSelectionControl {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  const [lastPressed, setLastPressed] = useState<string | null>(null);

  const toggle = (cardId: string, extend: boolean) => {
    setIds((previous) => {
      const next = new Set(previous);
      const flip = (id: string) => {
        if (!next.delete(id)) next.add(id);
      };
      if (extend && lastPressed) {
        const ends = [cardIds.indexOf(lastPressed), cardIds.indexOf(cardId)];
        cardIds.slice(Math.min(...ends), Math.max(...ends) + 1).forEach(flip);
      } else {
        flip(cardId);
      }
      return next;
    });
    setLastPressed(cardId);
  };

  return {
    ids,
    toggle,
    selectAll: () => setIds(new Set(cardIds)),
    clear: () => {
      setIds(new Set());
      setLastPressed(null);
    },
  };
}
