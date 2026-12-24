"use client";
/**
 * How a player looks at a deck in the editor, kept in this browser like the
 * row preferences beside it (`deck-row-preferences.ts`): no account setting,
 * no migration.
 *
 * It holds the view (list, grid, stacks, table or text) and the cards per row,
 * shared by every deck (I-37 requirement 2.2), and the folded groups of each deck (requirement 3.1).
 *
 * The persist middleware reads localStorage when the module loads in the
 * browser, and React's hydration render still sees the initial state, so a
 * server-rendered page never disagrees with the client.
 *
 * @module ui/deck-view-preferences
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isNarrowScreen } from "@/lib/ui/narrow-screen";

/** localStorage key shared with the Zustand persist middleware. */
export const DECK_VIEW_PREFERENCES_STORAGE_KEY = "magic-ai-builder-deck-view";

/** The densities the editor's grid offers, in cards per row. */
export const GRID_DENSITIES = [2, 3, 4, 6, 8] as const;

/** Cards per row in the editor's grid. */
export type GridDensity = (typeof GRID_DENSITIES)[number];

const DECK_VIEW_MODES = ["grid", "list", "stacks", "table", "text"] as const;

/** How the editor lays the main deck's cards out. */
export type DeckViewMode = (typeof DECK_VIEW_MODES)[number];

/** The views wider than a phone, which give way to the list there (requirement 2.7). */
const WIDE_VIEWS: ReadonlySet<DeckViewMode> = new Set(["stacks", "table"]);

/**
 * How many decks keep their folded groups. Past it, the deck folded longest
 * ago opens unfolded again, so the stored value stays a few kilobytes long.
 */
export const REMEMBERED_FOLD_DECKS = 100;

/** The part of the preferences that is stored. */
export interface DeckViewPreferences {
  readonly viewMode: DeckViewMode;
  readonly gridCols: GridDensity;
  /** Whether the stacks or the table were chosen on a narrow screen, which shows them only then. */
  readonly wideOnNarrow: boolean;
  /**
   * The keys of each deck's folded groups, by deck id, the last changed deck
   * at the end. A deck whose groups are all open is absent. Keys are those of
   * `groupCards`, which differ from one grouping to the next, so each grouping
   * keeps its own folds.
   */
  readonly foldedGroups: Readonly<Record<string, readonly string[]>>;
}

/** The preferences and the actions that change them. */
export interface DeckViewPreferencesStore extends DeckViewPreferences {
  /** Shows decks as a list, a grid, stacks, a table or text and remembers the choice. */
  readonly setViewMode: (mode: DeckViewMode) => void;
  /** Sets the grid's cards per row and remembers the choice. */
  readonly setGridCols: (cols: GridDensity) => void;
  /** Folds or opens groups of one deck, leaves its other groups alone, and remembers it. */
  readonly setGroupsFolded: (
    deckId: string,
    groupKeys: readonly string[],
    folded: boolean
  ) => void;
}

/** What a browser that stored nothing shows: the grid the editor always opened on. */
const DEFAULT_PREFERENCES: DeckViewPreferences = {
  viewMode: "grid",
  gridCols: 6,
  wideOnNarrow: false,
  foldedGroups: {},
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** The folded groups of an untrusted value, without the decks that have none. */
function readFoldedGroups(value: unknown): DeckViewPreferences["foldedGroups"] {
  if (!isRecord(value)) return DEFAULT_PREFERENCES.foldedGroups;
  const decks = Object.entries(value).flatMap(([deckId, stored]) => {
    if (!Array.isArray(stored)) return [];
    const keys = stored.filter((key) => typeof key === "string");
    return keys.length > 0 ? [[deckId, keys] as const] : [];
  });
  return Object.fromEntries(decks);
}

/**
 * Reads the stored preferences from an untrusted persisted blob.
 *
 * @param persisted - the state part of the localStorage value, or anything else
 * @returns each stored preference the editor still offers, and the default in
 *   place of one that is missing or unknown
 */
export function readDeckViewPreferences(
  persisted: unknown
): DeckViewPreferences {
  if (!isRecord(persisted)) return DEFAULT_PREFERENCES;
  const { viewMode, gridCols, wideOnNarrow, foldedGroups } = persisted;
  return {
    viewMode:
      DECK_VIEW_MODES.find((mode) => mode === viewMode) ??
      DEFAULT_PREFERENCES.viewMode,
    gridCols:
      GRID_DENSITIES.find((density) => density === gridCols) ??
      DEFAULT_PREFERENCES.gridCols,
    // Stored as `stacksOnNarrow` while the stacks were the only wide view.
    wideOnNarrow: (wideOnNarrow ?? persisted.stacksOnNarrow) === true,
    foldedGroups: readFoldedGroups(foldedGroups),
  };
}

/**
 * The view a screen shows: the one the player chose, but the list in place of
 * stacks or a table chosen on a wider screen (I-37 requirement 2.7).
 *
 * @param preferences - what this browser remembers
 * @param isNarrow - whether the screen is narrower than 768 px
 */
export function shownDeckView(
  { viewMode, wideOnNarrow }: DeckViewPreferences,
  isNarrow: boolean
): DeckViewMode {
  return WIDE_VIEWS.has(viewMode) && isNarrow && !wideOnNarrow
    ? "list"
    : viewMode;
}

/** A deck's folded groups once `groupKeys` are folded, or opened. */
function withKeysFolded(
  current: readonly string[],
  groupKeys: readonly string[],
  folded: boolean
): readonly string[] {
  const others = current.filter((key) => !groupKeys.includes(key));
  return folded ? [...others, ...groupKeys] : others;
}

/** `foldedGroups` once `deckId` has `keys` folded, that deck last. */
function withDeckFolds(
  foldedGroups: DeckViewPreferences["foldedGroups"],
  deckId: string,
  keys: readonly string[]
): DeckViewPreferences["foldedGroups"] {
  const otherDecks = Object.entries(foldedGroups).filter(
    ([id]) => id !== deckId
  );
  if (keys.length === 0) return Object.fromEntries(otherDecks);
  return Object.fromEntries(
    [...otherDecks, [deckId, keys] as const].slice(-REMEMBERED_FOLD_DECKS)
  );
}

/** Whether a deck's group is folded; a group nobody folded is open. */
export function isGroupFolded(
  preferences: DeckViewPreferences,
  deckId: string,
  groupKey: string
): boolean {
  return preferences.foldedGroups[deckId]?.includes(groupKey) ?? false;
}

/** The deck editor's view preferences, persisted to localStorage across reloads. */
export const useDeckViewPreferencesStore = create<DeckViewPreferencesStore>()(
  persist(
    (set) => ({
      ...DEFAULT_PREFERENCES,
      setViewMode: (viewMode) =>
        set((state) => ({
          viewMode,
          wideOnNarrow:
            WIDE_VIEWS.has(viewMode) &&
            ((viewMode === state.viewMode && state.wideOnNarrow) ||
              isNarrowScreen()),
        })),
      setGridCols: (gridCols) => set({ gridCols }),
      setGroupsFolded: (deckId, groupKeys, folded) =>
        set((state) => ({
          foldedGroups: withDeckFolds(
            state.foldedGroups,
            deckId,
            withKeysFolded(state.foldedGroups[deckId] ?? [], groupKeys, folded)
          ),
        })),
    }),
    {
      name: DECK_VIEW_PREFERENCES_STORAGE_KEY,
      partialize: ({ viewMode, gridCols, wideOnNarrow, foldedGroups }) => ({
        viewMode,
        gridCols,
        wideOnNarrow,
        foldedGroups,
      }),
      merge: (persisted, current) => ({
        ...current,
        ...readDeckViewPreferences(persisted),
      }),
    }
  )
);
