"use client";
/**
 * How a deck someone else built is laid out on this screen, now (I-37
 * requirement 2.7): the view its reader chose, or the list where the stacks are
 * too wide. The builder's twin is `useShownDeckView`.
 *
 * @module hooks/useShownReaderView
 */
import { useSyncExternalStore } from "react";
import { useIsNarrowScreen } from "@/lib/ui/narrow-screen";
import {
  DEFAULT_READER_CHOICE,
  rememberedReaderChoice,
  shownReaderView,
  subscribeToReaderChoice,
  type ReaderView,
} from "@/lib/ui/reader-view-preferences";

/**
 * The view on screen; it follows the reader's choice and the screen's width. The
 * server renders the list, and the browser corrects it after hydration.
 */
export function useShownReaderView(): ReaderView {
  const isNarrow = useIsNarrowScreen();
  const choice = useSyncExternalStore(
    subscribeToReaderChoice,
    rememberedReaderChoice,
    () => DEFAULT_READER_CHOICE
  );
  return shownReaderView(choice, isNarrow);
}
