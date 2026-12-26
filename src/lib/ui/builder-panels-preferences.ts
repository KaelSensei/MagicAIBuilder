"use client";
/**
 * Which panels stand beside the deck in the builder: on a tablet held upright,
 * where two of its three panels fit, the search or the statistics (I-117
 * requirement 3.4); from 1024 px up, the card panel, open or closed (I-37
 * requirement 6.1). One choice for every deck, kept in this browser like the
 * deck's view (`deck-view-preferences.ts`).
 *
 * @module ui/builder-panels-preferences
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useIsDesktopScreen } from "@/lib/ui/narrow-screen";

/** localStorage key shared with the Zustand persist middleware. */
export const BUILDER_PANELS_STORAGE_KEY = "magic-ai-builder-panels";

/** A panel that can stand beside the deck, which is always shown. */
export type BesidePanel = "search" | "stats";

/** The part of the preferences that is stored. */
export interface BuilderPanelsPreferences {
  /** The panel beside the deck on a tablet. */
  readonly beside: BesidePanel;
  /** Whether the player opened the card panel, which a narrower screen leaves out. */
  readonly isCardPanelOpen: boolean;
}

/** The preferences and the actions that change them. */
export interface BuilderPanelsPreferencesStore extends BuilderPanelsPreferences {
  /** Puts this panel beside the deck and remembers it. */
  readonly showBeside: (panel: BesidePanel) => void;
  /** Opens the card panel, or closes it, and remembers it. */
  readonly toggleCardPanel: () => void;
}

/**
 * Reads the stored preferences from an untrusted persisted blob.
 *
 * @param persisted - the state part of the localStorage value, or anything else
 * @returns the stored choices, with the search and a closed card panel in place
 *   of what is missing or unknown
 */
export function readBuilderPanels(
  persisted: unknown
): BuilderPanelsPreferences {
  const stored: object =
    typeof persisted === "object" && persisted !== null ? persisted : {};
  return {
    beside: Reflect.get(stored, "beside") === "stats" ? "stats" : "search",
    isCardPanelOpen: Reflect.get(stored, "isCardPanelOpen") === true,
  };
}

/** The panels beside the deck, persisted to localStorage across reloads and decks. */
export const useBuilderPanelsPreferencesStore =
  create<BuilderPanelsPreferencesStore>()(
    persist(
      (set) => ({
        ...readBuilderPanels(null),
        showBeside: (beside) => set({ beside }),
        toggleCardPanel: () =>
          set(({ isCardPanelOpen }) => ({ isCardPanelOpen: !isCardPanelOpen })),
      }),
      {
        name: BUILDER_PANELS_STORAGE_KEY,
        partialize: ({ beside, isCardPanelOpen }) => ({
          beside,
          isCardPanelOpen,
        }),
        merge: (persisted, current) => ({
          ...current,
          ...readBuilderPanels(persisted),
        }),
      }
    )
  );

/** Whether the card panel is on screen: open, on a screen wide enough for it. */
export function useIsCardPanelShown(): boolean {
  const isOpen = useBuilderPanelsPreferencesStore((s) => s.isCardPanelOpen);
  return useIsDesktopScreen() && isOpen;
}
