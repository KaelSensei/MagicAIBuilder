"use client";
/**
 * Which panel the builder shows beside the deck on a tablet held upright, where
 * two of its three panels fit (I-117 requirement 3.4). One choice for every
 * deck, kept in this browser like the deck's view (`deck-view-preferences.ts`).
 *
 * @module ui/builder-panels-preferences
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

/** localStorage key shared with the Zustand persist middleware. */
export const BUILDER_PANELS_STORAGE_KEY = "magic-ai-builder-panels";

/** A panel that can stand beside the deck, which is always shown. */
export type BesidePanel = "search" | "stats";

/** The preference and the action that changes it. */
export interface BuilderPanelsPreferencesStore {
  readonly beside: BesidePanel;
  /** Puts this panel beside the deck and remembers it. */
  readonly showBeside: (panel: BesidePanel) => void;
}

/**
 * Reads the stored panel from an untrusted persisted blob.
 *
 * @param persisted - the state part of the localStorage value, or anything else
 * @returns the stored panel, or the search when it is missing or unknown
 */
export function readBesidePanel(persisted: unknown): BesidePanel {
  const isStats =
    typeof persisted === "object" &&
    persisted !== null &&
    Reflect.get(persisted, "beside") === "stats";
  return isStats ? "stats" : "search";
}

/** The panel beside the deck, persisted to localStorage across reloads and decks. */
export const useBuilderPanelsPreferencesStore =
  create<BuilderPanelsPreferencesStore>()(
    persist(
      (set) => ({
        beside: "search",
        showBeside: (beside) => set({ beside }),
      }),
      {
        name: BUILDER_PANELS_STORAGE_KEY,
        partialize: ({ beside }) => ({ beside }),
        merge: (persisted, current) => ({
          ...current,
          beside: readBesidePanel(persisted),
        }),
      }
    )
  );
