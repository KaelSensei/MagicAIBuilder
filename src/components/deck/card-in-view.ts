"use client";
/**
 * The card of the open deck the player looks at: the one the pointer rests on,
 * or the keyboard focus reached, last (I-37 requirements 6.1 and 6.4).
 *
 * Deck building (ui state). The editor's box listens for all its cards, which
 * each view marks with `data-deck-card`, and writes the card's id to a store
 * that the card panel alone reads: no card, and no view, is drawn again when
 * the pointer moves.
 *
 * @module deck/card-in-view
 */
import { useEffect, useRef, type FocusEvent, type PointerEvent } from "react";
import { create } from "zustand";

/**
 * How long the pointer rests on a card before it counts, in ms. A pointer on
 * its way to the panel's links crosses other cards, which must not take the
 * place of the one it left.
 */
const REST_MS = 100;

/** The id of the card looked at last; null until the player reaches one. */
export const useCardInViewStore = create<{ readonly cardId: string | null }>(
  () => ({ cardId: null })
);

/** The card an event happened on; none in the deck's other controls, or in a dialog. */
function cardIdAt(target: EventTarget): string | undefined {
  return target instanceof Element
    ? target.closest<HTMLElement>("[data-deck-card]")?.dataset.deckCard
    : undefined;
}

/** The handlers of the element that holds the deck's cards. */
export function useCardInView() {
  const resting = useRef<{
    readonly cardId: string;
    readonly timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const leave = () => {
    clearTimeout(resting.current?.timer);
    resting.current = null;
  };
  useEffect(() => () => clearTimeout(resting.current?.timer), []);

  const show = (cardId: string | undefined) => {
    leave();
    if (cardId) useCardInViewStore.setState({ cardId });
  };

  return {
    onPointerOver: ({ target, pointerType }: PointerEvent) => {
      const cardId = cardIdAt(target);
      // A finger does not rest before it presses.
      if (pointerType === "touch") return show(cardId);
      // From one part of the card to another: it is still resting there.
      if (cardId === resting.current?.cardId) return;
      leave();
      if (!cardId) return;
      const timer = setTimeout(() => show(cardId), REST_MS);
      resting.current = { cardId, timer };
    },
    onPointerLeave: leave,
    onFocus: ({ target }: FocusEvent) => show(cardIdAt(target)),
  };
}
