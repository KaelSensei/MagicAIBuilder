"use client";
/**
 * Keeps the keyboard's place when an edit takes away the button that made it.
 *
 * Deck building (ui), loaded with `BuildScreen`. A line leaves with its last copy: without this,
 * focus would fall back to the top of the page.
 *
 * @module builder/builds/use-focus-in-place
 */
import { useEffect, useRef, type FocusEvent } from "react";

/** Marks a heading that takes the focus of a button gone from under it; give it `tabIndex={-1}`. */
export const FOCUS_PLACE = { "data-focus-place": "" } as const;

/**
 * @param shown - what the buttons are drawn from: focus is checked each time it changes
 * @returns the props of the element around the headings and their buttons
 */
export function useFocusInPlace(shown: unknown) {
  const container = useRef<HTMLDivElement>(null);
  const last = useRef<{
    readonly pressed: HTMLElement;
    readonly section: HTMLElement | null;
  } | null>(null);

  useEffect(() => {
    if (last.current === null || last.current.pressed.isConnected) return;
    const { section } = last.current;
    last.current = null;
    if (document.activeElement !== document.body) return;
    const from = section?.isConnected ? section : container.current;
    from?.querySelector<HTMLElement>("[data-focus-place]")?.focus();
  }, [shown]);

  return {
    ref: container,
    onFocus: ({ target, currentTarget }: FocusEvent<HTMLElement>) => {
      // React sends the focus of an open menu here too, though it is elsewhere in the page.
      if (!currentTarget.contains(target)) return;
      last.current = { pressed: target, section: target.closest("section") };
    },
  };
}
