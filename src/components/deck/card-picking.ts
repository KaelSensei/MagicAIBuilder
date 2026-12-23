/**
 * How a press on a main deck card selects it: Ctrl or ⌘ ticks it, and Shift
 * ticks a range once the player is selecting. Ctrl+A or ⌘+A in the deck ticks
 * every card (I-37 requirement 5.1).
 *
 * Deck building (ui). A row and a tile put {@link pickOnModifiedClick} on their
 * outer box, in the capture phase: the press must not also open the card or
 * press the button under the pointer. The keyboard has the card's own box, and
 * a finger the long press of `use-card-pick-gestures`.
 *
 * @module deck/card-picking
 */
import type { KeyboardEvent, MouseEvent } from "react";
import type { MainDeckSelection } from "@/hooks/useMainDeckSelection";

/** The part of the selection a card reads. */
export type CardPicking = Pick<MainDeckSelection, "isOn" | "ids" | "toggle">;

/** What keeps its own Ctrl+A: a field being edited. */
const FIELD = "input, textarea, select";

/** What keeps its own Ctrl, ⌘ and Shift press: a link, and a field being edited. */
const KEEPS_ITS_CLICK = `a, ${FIELD}`;

/**
 * The element pressed, when the press is the card's to read: neither on a link
 * or a field, nor in a menu or dialog the row opened elsewhere on the page,
 * whose events React also passes on.
 */
export function pressedPartOfCard({
  target,
  currentTarget,
}: Pick<MouseEvent<HTMLElement>, "target" | "currentTarget">): Element | null {
  if (!(target instanceof Element) || !currentTarget.contains(target)) {
    return null;
  }
  return target.closest(KEEPS_ITS_CLICK) === null ? target : null;
}

/**
 * The capture-phase click handler of a card's row or tile.
 *
 * @param picking - the main deck's selection
 * @param cardId - the card of the row or tile
 */
export function pickOnModifiedClick(picking: CardPicking, cardId: string) {
  return (event: MouseEvent<HTMLElement>): void => {
    const { ctrlKey, metaKey, shiftKey } = event;
    if (!ctrlKey && !metaKey && !(shiftKey && picking.isOn)) return;
    if (pressedPartOfCard(event) === null) return;
    event.preventDefault();
    event.stopPropagation();
    picking.toggle(cardId, shiftKey);
  };
}

/**
 * The key handler of the open deck: Ctrl+A or ⌘+A ticks every card of the main
 * deck instead of selecting the page's text. A field keeps it for its words.
 *
 * @param selectAll - starts the selection with every card ticked
 */
export function selectAllOnShortcut(selectAll: () => void) {
  return (event: KeyboardEvent<HTMLElement>): void => {
    const { target, currentTarget, key } = event;
    if (!event.ctrlKey && !event.metaKey) return;
    if (event.altKey || event.shiftKey || key.toLowerCase() !== "a") return;
    // React also passes on the keys of a dialog the deck opened elsewhere on
    // the page.
    if (!(target instanceof Element) || !currentTarget.contains(target)) return;
    if (target.closest(FIELD) !== null) return;
    event.preventDefault();
    selectAll();
  };
}
