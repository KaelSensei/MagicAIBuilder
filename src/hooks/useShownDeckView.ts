"use client";
/**
 * How the editor lays the main deck out on this screen, now (I-37 requirement
 * 2.7): the view the player chose, or the list where the stacks or
 * the table are too wide.
 *
 * @module hooks/useShownDeckView
 */
import { useSyncExternalStore } from "react";
import {
  shownDeckView,
  useDeckViewPreferencesStore,
  type DeckViewMode,
} from "@/lib/ui/deck-view-preferences";
import {
  isNarrowScreen,
  subscribeToNarrowScreen,
} from "@/lib/ui/narrow-screen";

/** The view on screen; it follows the player's choice and the screen's width. */
export function useShownDeckView(): DeckViewMode {
  const isNarrow = useSyncExternalStore(
    subscribeToNarrowScreen,
    isNarrowScreen,
    () => false
  );
  return useDeckViewPreferencesStore((state) => shownDeckView(state, isNarrow));
}
