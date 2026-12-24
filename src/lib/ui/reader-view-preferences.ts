"use client";
/**
 * How the reader of this browser looks at a deck someone else built, on its
 * public page and behind its share link (I-37 requirements 2.7 and 2.8): the
 * list, whole cards, stacks or text, one choice for every deck.
 *
 * Kept apart from the builder's view (`deck-view-preferences`), whose grid,
 * table, density and folds these pages do not have, and whose default would open
 * them on whole cards. The choice belongs to the reader: it never reaches the
 * deck or its author.
 *
 * The persist middleware reads localStorage when the module loads in the
 * browser, and React's hydration render still sees the initial state, so a
 * server-rendered page never disagrees with the client.
 *
 * @module ui/reader-view-preferences
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isNarrowScreen } from "@/lib/ui/narrow-screen";

/** localStorage key shared with the Zustand persist middleware. */
export const READER_VIEW_PREFERENCES_STORAGE_KEY =
  "magic-ai-builder-reader-view";

const READER_VIEWS = ["list", "cards", "stacks", "text"] as const;

/** How the page lays the deck's cards out. */
export type ReaderView = (typeof READER_VIEWS)[number];

/** The part of the preferences that is stored. */
export interface ReaderViewPreferences {
  readonly view: ReaderView;
  /** Whether the stacks were chosen on a narrow screen, which shows them only then. */
  readonly stacksOnNarrow: boolean;
}

/** The preferences and the action that changes them. */
export interface ReaderViewPreferencesStore extends ReaderViewPreferences {
  /** Shows decks in this view and remembers the choice. */
  readonly setView: (view: ReaderView) => void;
}

/** What a browser that stored nothing shows: the list the pages always opened on. */
const DEFAULT_PREFERENCES: ReaderViewPreferences = {
  view: "list",
  stacksOnNarrow: false,
};

/**
 * Reads the stored preferences from an untrusted persisted blob.
 *
 * @param persisted - the state part of the localStorage value, or anything else
 * @returns the stored view, or the list when it is missing or no longer offered
 */
export function readReaderViewPreferences(
  persisted: unknown
): ReaderViewPreferences {
  if (typeof persisted !== "object" || persisted === null) {
    return DEFAULT_PREFERENCES;
  }
  const stored: unknown = Reflect.get(persisted, "view");
  return {
    view:
      READER_VIEWS.find((view) => view === stored) ?? DEFAULT_PREFERENCES.view,
    stacksOnNarrow: Reflect.get(persisted, "stacksOnNarrow") === true,
  };
}

/**
 * The view a screen shows: the one the reader chose, but the list in place of
 * stacks chosen on a wider screen (I-37 requirement 2.7).
 *
 * @param preferences - what this browser remembers
 * @param isNarrow - whether the screen is narrower than 768 px
 */
export function shownReaderView(
  { view, stacksOnNarrow }: ReaderViewPreferences,
  isNarrow: boolean
): ReaderView {
  return view === "stacks" && isNarrow && !stacksOnNarrow ? "list" : view;
}

/** The reader's view, persisted to localStorage across reloads and decks. */
export const useReaderViewPreferencesStore =
  create<ReaderViewPreferencesStore>()(
    persist(
      (set) => ({
        ...DEFAULT_PREFERENCES,
        setView: (view) =>
          set((state) => ({
            view,
            // `stacksOnNarrow` is only ever true while the view is the stacks.
            stacksOnNarrow:
              view === "stacks" && (state.stacksOnNarrow || isNarrowScreen()),
          })),
      }),
      {
        name: READER_VIEW_PREFERENCES_STORAGE_KEY,
        partialize: ({ view, stacksOnNarrow }) => ({ view, stacksOnNarrow }),
        merge: (persisted, current) => ({
          ...current,
          ...readReaderViewPreferences(persisted),
        }),
      }
    )
  );
