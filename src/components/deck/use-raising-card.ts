"use client";
/**
 * What a card of the stacks tells its stack: the pointer or the focus reached
 * it, its actions open or close, it is gone. `raised-card` answers which card
 * stands over the others.
 *
 * Deck building (ui), loaded with `StacksView`.
 *
 * @module deck/use-raising-card
 */
import {
  useEffect,
  useId,
  useRef,
  type Dispatch,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import type { RaiseEvent } from "@/components/deck/raised-card";

interface RaisingCard {
  readonly id: string;
  /** The card's outer box. */
  readonly node: { readonly current: HTMLElement | null };
  /** Whether its actions are open. */
  readonly isOpen: boolean;
  readonly send: Dispatch<RaiseEvent>;
}

/** Closes the open actions at a press outside their card. */
function useCloseOutside({ node, isOpen, send }: Omit<RaisingCard, "id">) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOutside = ({ target }: Event) => {
      if (target instanceof Node && node.current?.contains(target)) return;
      send({ type: "closeActions" });
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [node, isOpen, send]);
}

/**
 * The handlers of a card's outer box, and the props of the button that opens
 * its actions, whose panel takes `actionsId`.
 */
export function useRaisingCard({ id, node, isOpen, send }: RaisingCard) {
  const actionsId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  useCloseOutside({ node, isOpen, send });
  useEffect(() => () => send({ type: "gone", id }), [send, id]);

  return {
    actionsId,
    actionsButton: {
      ref: buttonRef,
      "aria-expanded": isOpen,
      "aria-controls": isOpen ? actionsId : undefined,
      onClick: () => send({ type: "toggleActions", id }),
    },
    handlers: {
      // A finger does not hover: its press gives the focus.
      onPointerEnter: ({ pointerType }: PointerEvent) => {
        if (pointerType !== "touch") send({ type: "pointerOver", id });
      },
      onPointerLeave: ({ pointerType }: PointerEvent) => {
        if (pointerType !== "touch") send({ type: "pointerOut", id });
      },
      onFocus: () => send({ type: "focus", id }),
      onBlur: ({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) => {
        if (!currentTarget.contains(relatedTarget)) send({ type: "blur", id });
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (!isOpen || event.key !== "Escape") return;
        // Consumed here: the builder's own Escape would clear the search.
        event.preventDefault();
        send({ type: "closeActions" });
        buttonRef.current?.focus();
      },
    },
  };
}
