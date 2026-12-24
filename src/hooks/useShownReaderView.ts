"use client";
/**
 * How a deck someone else built is laid out on this screen, now (I-37
 * requirement 2.7): the view its reader chose, or the list where the stacks are
 * too wide. The builder's twin is `useShownDeckView`.
 *
 * @module hooks/useShownReaderView
 */
import { useIsNarrowScreen } from "@/lib/ui/narrow-screen";
import {
  shownReaderView,
  useReaderViewPreferencesStore,
  type ReaderView,
} from "@/lib/ui/reader-view-preferences";

/** The view on screen; it follows the reader's choice and the screen's width. */
export function useShownReaderView(): ReaderView {
  const isNarrow = useIsNarrowScreen();
  return useReaderViewPreferencesStore((state) =>
    shownReaderView(state, isNarrow)
  );
}
