"use client";
/**
 * Brings the builder's search on screen with the focus in its field, at any
 * width: "/", and quick add's "Go to the card search".
 *
 * @module components/builder/useShowSearchField
 */
import { useCallback, useEffect, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { BuilderMobilePanel } from "@/components/builder/BuilderMobileTabBar";
import { focusSearchField } from "@/components/builder/focus-search-field";
import { useUIStore } from "@/lib/ui/store";

/**
 * Answers "/" from every search tab. A phone or a tablet may have the search
 * hidden, and a hidden field takes no focus, so `flushSync` shows it first; the
 * focus set later, outside the press, would not bring up iOS Safari's keyboard.
 *
 * @param showPanel - brings a panel on screen; the same function at each render
 * @param controls - the search panel's controls
 * @returns the function that shows the search and focuses its field
 */
export function useShowSearchField(
  showPanel: (panel: BuilderMobilePanel) => void,
  controls: RefObject<HTMLElement | null>
): () => void {
  const showSearchField = useCallback(() => {
    flushSync(() => showPanel("search"));
    focusSearchField(controls.current);
  }, [showPanel, controls]);

  useEffect(
    () =>
      useUIStore.subscribe((state, previous) => {
        if (state.searchFocusSignal !== previous.searchFocusSignal) {
          showSearchField();
        }
      }),
    [showSearchField]
  );

  return showSearchField;
}
