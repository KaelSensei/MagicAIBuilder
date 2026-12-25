"use client";
/**
 * Keeps the keyboard in the deck when the card that has the focus leaves its
 * place: removed, moved to another zone, or filed under another category (I-04,
 * WCAG 2.2 SC 2.4.3, https://www.w3.org/TR/WCAG22/#focus-order, read
 * 2026-12-23). The browser drops the focus on the page's top otherwise.
 *
 * Deck building (ui). It reads the cards from the page, where each view marks
 * its tiles and rows with `data-deck-card`, so the list, the grid, the stacks
 * and the side zones need nothing else.
 *
 * @module deck/use-card-focus-keeper
 */
import { useLayoutEffect, useRef, type FocusEvent } from "react";
import { neighboursOf } from "@/components/deck/card-neighbours";

/** The control of a card that has the keyboard, and what stood around it. */
interface HeldFocus {
  readonly control: Element;
  /** The control's accessible name: a card drawn again has the same one. */
  readonly label: string | null;
  readonly cardId: string;
  /** The cards on screen, in reading order. */
  readonly cardIds: readonly string[];
  /** The element that holds the cards. */
  readonly list: HTMLElement;
}

const CARD = "[data-deck-card]";

/**
 * A card's first control but its drag grip, which dnd-kit gives a role
 * description: it opens or ticks the card. Never the next card's Remove, which
 * a held Enter would press.
 */
const MAIN_CONTROL = ":is(button, summary):not([aria-roledescription])";

function cardIdOf(card: HTMLElement): string {
  return card.dataset.deckCard ?? "";
}

/** Tries each element in turn until one takes the focus: a hidden one does not. */
function focusFirst(candidates: Iterable<Element | null | undefined>): void {
  for (const candidate of candidates) {
    if (!(candidate instanceof HTMLElement)) continue;
    candidate.focus();
    if (document.activeElement === candidate) return;
  }
}

/** Where the focus goes, best first, once `held.control` has left the page. */
function* successors(held: HeldFocus): Generator<Element | null | undefined> {
  const cards = new Map(
    Array.from(held.list.querySelectorAll<HTMLElement>(CARD), (card) => [
      cardIdOf(card),
      card,
    ])
  );
  const same = cards.get(held.cardId);
  if (same) {
    yield Array.from(same.querySelectorAll("[aria-label]")).find(
      (control) => control.getAttribute("aria-label") === held.label
    );
  }
  for (const id of [held.cardId, ...neighboursOf(held.cardId, held.cardIds)]) {
    yield cards.get(id)?.querySelector(MAIN_CONTROL);
  }
  yield held.list;
}

/**
 * The handlers of the element that holds the cards, which must take the focus
 * itself (`tabIndex={-1}`) for a list its last card has left.
 *
 * A press of the mouse moves nothing: its button has no visible focus to lose.
 */
export function useCardFocusKeeper() {
  const held = useRef<HeldFocus | null>(null);

  // After every render: any of them can take the card away or reorder the rest.
  useLayoutEffect(() => {
    const last = held.current;
    if (!last) return;
    if (last.control.isConnected) return;
    held.current = null;
    if (document.activeElement === document.body) focusFirst(successors(last));
  });

  return {
    onFocus: ({ target, currentTarget }: FocusEvent<HTMLElement>) => {
      const card = target.closest<HTMLElement>(CARD);
      held.current =
        card && target.matches(":focus-visible")
          ? {
              control: target,
              label: target.getAttribute("aria-label"),
              cardId: cardIdOf(card),
              cardIds: Array.from(
                currentTarget.querySelectorAll<HTMLElement>(CARD),
                cardIdOf
              ),
              list: currentTarget,
            }
          : null;
    },
    onBlur: () => {
      held.current = null;
    },
  };
}
