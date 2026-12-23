"use client";
/**
 * Selecting several cards of the main deck (I-37 slice 9, requirement 5.1):
 * whether the player is selecting, and which cards are ticked.
 *
 * Deck building (ui state), for the open editor. It lives in memory only and
 * ends when another deck opens. The rules of a press are `card-selection`'s.
 *
 * @module hooks/useMainDeckSelection
 */
import { useState } from "react";
import {
  useCardSelection,
  type CardSelectionControl,
} from "@/hooks/useCardSelection";
import type { CardGroup } from "@/lib/deck/sort";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";

/** The selection of the main deck, and the way in and out of it. */
export interface MainDeckSelection extends CardSelectionControl {
  /** Whether the view on screen lets the player select: the text does not. */
  readonly isOffered: boolean;
  /** Whether the player is selecting: the cards show their boxes. */
  readonly isOn: boolean;
  /** Starts selecting, with no card ticked. */
  readonly start: () => void;
  /** Ticks every card, and starts selecting if the player was not. */
  readonly selectAll: () => void;
  /** Stops selecting and unticks every card. */
  readonly stop: () => void;
}

/**
 * The main deck's selection. A card the in-deck filter hides, or that left the
 * main deck, is unticked. A folded group keeps its ticks; a range skips its
 * cards, which the player cannot see.
 *
 * @param deckId - the open deck
 * @param groups - the main deck's groups on screen, as the filter leaves them
 * @param isOffered - whether the view on screen lets the player select; the
 *   selection ends when it does not
 */
export function useMainDeckSelection(
  deckId: string,
  groups: readonly CardGroup[],
  isOffered: boolean
): MainDeckSelection {
  const [openDeckId, setOpenDeckId] = useState(deckId);
  const [isOn, setIsOn] = useState(false);
  const folded = useDeckViewPreferencesStore(
    (state) => state.foldedGroups[deckId]
  );
  const idsOf = (shown: readonly CardGroup[]) =>
    shown.flatMap((group) => group.cards.map((card) => card.id));
  const selection = useCardSelection(
    idsOf(groups),
    // The filter holds its groups open, whatever their stored fold.
    idsOf(
      groups.filter((group) => group.allCards || !folded?.includes(group.key))
    )
  );
  const start = () => setIsOn(true);
  const stop = () => {
    setIsOn(false);
    selection.clear();
  };
  // Another deck opened in the same editor: nothing of the selection follows,
  // and coming back does not start it again. React renders again before it
  // paints. https://react.dev/reference/react/useState#storing-information-from-previous-renders
  // (read 2026-12-23)
  if (openDeckId !== deckId) {
    setOpenDeckId(deckId);
    stop();
  }
  if (isOn && !isOffered) stop();

  return {
    ...selection,
    isOffered,
    isOn,
    start,
    stop,
    toggle: (cardId, extend) => {
      start();
      selection.toggle(cardId, extend);
    },
    selectAll: () => {
      start();
      selection.selectAll();
    },
  };
}
