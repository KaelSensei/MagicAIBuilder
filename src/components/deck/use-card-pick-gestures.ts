"use client";
/**
 * The presses that tick a main deck card from its row or tile: a finger held on
 * it, which has no Ctrl key to press, and the presses `card-picking` reads
 * (I-37 requirement 5.1).
 *
 * Deck building (ui). A finger that scrolls, lifts early or is joined by another
 * ticks nothing. While one is held, the browser's own answers to it (its menu,
 * and the drag of the image) are held back, and so is the click it ends with.
 *
 * @module deck/use-card-pick-gestures
 */
import {
  useEffect,
  useRef,
  type PointerEvent,
  type SyntheticEvent,
} from "react";
import {
  pickOnModifiedClick,
  pressedPartOfCard,
  type CardPicking,
} from "@/components/deck/card-picking";

/** How long a finger stays on a card before it ticks it, in ms: Android's own delay for a long press. */
const LONG_PRESS_MS = 500;

/** How far a finger can tremble and still be held in place, in CSS px. */
const TREMBLE_PX = 10;

/** The drag grips: dnd-kit gives each one this attribute, and holding one starts a drag. */
const DRAG_GRIP = "[aria-roledescription]";

/** A finger on the card. */
interface HeldPress {
  readonly x: number;
  readonly y: number;
  readonly timer: ReturnType<typeof setTimeout>;
}

/**
 * Holds back the click a long press ends with, wherever it lands: the selection
 * bar takes the toolbar's place, so another control may be under the finger by
 * then. Not every browser sends that click, so the next press ends the wait. A
 * key's click has no `detail`, and is never that one.
 */
function holdBackItsClick(): void {
  const stop = () => {
    window.removeEventListener("click", holdBack, true);
    window.removeEventListener("pointerdown", stop, true);
  };
  const holdBack = (event: globalThis.MouseEvent) => {
    if (event.detail === 0) return;
    stop();
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener("click", holdBack, true);
  window.addEventListener("pointerdown", stop, true);
}

/**
 * For the row or tile that spreads the gestures: a held finger must not select
 * its text or open iOS's menu of the image. The note's field keeps both.
 */
export const HOLDABLE_CARD_CLASS =
  "[-webkit-touch-callout:none] [@media(pointer:coarse)]:select-none [&_textarea]:select-text";

/**
 * The handlers of a card's outer box.
 *
 * @param picking - the main deck's selection
 * @param cardId - the card of the row or tile
 */
export function useCardPickGestures(picking: CardPicking, cardId: string) {
  const held = useRef<HeldPress | null>(null);
  const release = () => {
    clearTimeout(held.current?.timer);
    held.current = null;
  };
  useEffect(() => () => clearTimeout(held.current?.timer), []);

  const holdBack = (event: SyntheticEvent<HTMLElement>) => {
    if (held.current) event.preventDefault();
  };

  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      release();
      if (event.pointerType === "mouse" || !event.isPrimary) return;
      const pressed = pressedPartOfCard(event);
      if (pressed === null || pressed.closest(DRAG_GRIP) !== null) return;
      held.current = {
        x: event.clientX,
        y: event.clientY,
        timer: setTimeout(() => {
          holdBackItsClick();
          picking.toggle(cardId, false);
        }, LONG_PRESS_MS),
      };
    },
    onPointerMove: ({ clientX, clientY }: PointerEvent<HTMLElement>) => {
      if (!held.current) return;
      const { x, y } = held.current;
      if (Math.hypot(clientX - x, clientY - y) > TREMBLE_PX) release();
    },
    onPointerUp: release,
    onPointerCancel: release,
    onContextMenu: holdBack,
    onDragStart: holdBack,
    onClickCapture: pickOnModifiedClick(picking, cardId),
  };
}
