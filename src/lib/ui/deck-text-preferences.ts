"use client";
/**
 * What the Text view shows beside each card's name (I-37 requirement 2.6): its
 * mana cost, its price, both or neither. Kept in this browser like the view
 * itself (`deck-view-preferences.ts`), but loaded with the Text view only, so it
 * stays out of the builder's first load.
 *
 * @module ui/deck-text-preferences
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

/** localStorage key shared with the Zustand persist middleware. */
export const DECK_TEXT_PREFERENCES_STORAGE_KEY = "magic-ai-builder-deck-text";

/** The part of the preferences that is stored. */
export interface DeckTextPreferences {
  readonly manaCost: boolean;
  readonly price: boolean;
}

/** The preferences and the action that changes them. */
export interface DeckTextPreferencesStore extends DeckTextPreferences {
  /** Shows or hides one detail, leaves the other alone, and remembers it. */
  readonly toggle: (detail: keyof DeckTextPreferences) => void;
}

/**
 * Reads the stored details from an untrusted persisted blob.
 *
 * @param persisted - the state part of the localStorage value, or anything else
 * @returns each detail, hidden when it is missing or not a yes
 */
export function readDeckTextPreferences(
  persisted: unknown
): DeckTextPreferences {
  const isShown = (detail: keyof DeckTextPreferences): boolean =>
    typeof persisted === "object" &&
    persisted !== null &&
    Reflect.get(persisted, detail) === true;
  return { manaCost: isShown("manaCost"), price: isShown("price") };
}

/** The Text view's details, persisted to localStorage across reloads and decks. */
export const useDeckTextPreferencesStore = create<DeckTextPreferencesStore>()(
  persist(
    (set) => ({
      manaCost: false,
      price: false,
      toggle: (detail) => set((state) => ({ [detail]: !state[detail] })),
    }),
    {
      name: DECK_TEXT_PREFERENCES_STORAGE_KEY,
      partialize: ({ manaCost, price }) => ({ manaCost, price }),
      merge: (persisted, current) => ({
        ...current,
        ...readDeckTextPreferences(persisted),
      }),
    }
  )
);
