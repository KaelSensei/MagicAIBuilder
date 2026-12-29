"use client";
/**
 * What the Theme panel's editor holds: the player's changes over the theme
 * stored with the deck, and their save (I-102 slice 2).
 *
 * Deck analysis (ui). The changes are kept apart from the stored theme, and
 * only once there are some: without any, the editor shows whatever the deck
 * holds, so a theme another tab saved appears when the deck is read again. A
 * failed save keeps the changes, and pressing Save sends them again
 * (AC-102-02).
 * Not responsible for: sending the save, its toasts, its conflict and its
 * pause, which are the deck store's (`setTheme`).
 *
 * @module components/deck/use-theme-editor
 */
import { useMemo, useState, type Dispatch } from "react";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import { readHandle, readStoredTheme } from "@/lib/deck/stored-theme";
import { useDeckStore } from "@/lib/deck/store";
import { themeKey } from "@/lib/deck/theme-key";
import type { Deck } from "@/lib/deck/types";
import {
  draftFromTheme,
  holdsSameTheme,
  isBlankDraft,
  themeDraftReducer,
  themeFromDraft,
  type ThemeDraft,
  type ThemeDraftAction,
} from "./theme-draft";

/**
 * Where the theme on screen stands:
 * - `none`: the deck has no theme and the player named none;
 * - `unreadable`: the deck stores a theme this version cannot read, which stays
 *   until the player saves another;
 * - `saved`, `savedHere`: it is the stored one, on the server or, for a guest
 *   deck, in this browser;
 * - `changed`, `removed`: the player changed it, or removed every handle;
 * - `saving`: its save is on its way.
 */
export type ThemeEditorState =
  | "none"
  | "unreadable"
  | "saved"
  | "savedHere"
  | "changed"
  | "removed"
  | "saving";

/** The theme's editor, as the panel drives it. */
export interface ThemeEditor {
  readonly draft: ThemeDraft;
  readonly dispatch: Dispatch<ThemeDraftAction>;
  readonly state: ThemeEditorState;
  /** The row the last save was refused for, while it still has no value. */
  readonly refusedId: number | null;
  /**
   * Saves the changes; nothing when there are none or a save is on its way.
   *
   * @returns the position of the handle without a value the save is refused
   *   for (AC-102-101), `null` when it is not refused
   */
  readonly save: () => number | null;
  readonly discard: () => void;
}

/**
 * Edits the theme of the deck open in the store.
 *
 * @param deck - the open deck; mount one editor per deck
 */
export function useThemeEditor(deck: Deck): ThemeEditor {
  const setTheme = useDeckStore((store) => store.setTheme);
  const stored = useMemo(() => readStoredTheme(deck.theme), [deck.theme]);
  const storedDraft = useMemo(
    () => draftFromTheme(stored.kind === "theme" ? stored.theme : null),
    [stored]
  );
  const [changes, setChanges] = useState<ThemeDraft | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [refused, setRefused] = useState<number | null>(null);
  const draft = changes ?? storedDraft;
  const isChanged =
    !holdsSameTheme(draft, storedDraft) &&
    !(stored.kind === "none" && isBlankDraft(draft));

  const send = async () => {
    const theme = themeFromDraft(draft);
    setIsSaving(true);
    await setTheme(theme);
    setIsSaving(false);
    const held = useDeckStore.getState().decks[deck.id]?.theme;
    if (themeKey(held) !== themeKey(theme)) return;
    // What the player typed since is not saved yet.
    setChanges((current) => (current === changes ? null : current));
  };

  const state = (): ThemeEditorState => {
    if (isSaving) return "saving";
    if (isChanged) return draft.handles.length === 0 ? "removed" : "changed";
    if (stored.kind !== "theme") return stored.kind;
    return isGuestDeckId(deck.id) ? "savedHere" : "saved";
  };

  return {
    draft,
    dispatch: (action) =>
      setChanges((current) =>
        themeDraftReducer(current ?? storedDraft, action)
      ),
    state: state(),
    refusedId:
      draft.handles.find((row) => row.id === refused && !readHandle(row))?.id ??
      null,
    save: () => {
      if (!isChanged || isSaving) return null;
      const position = draft.handles.findIndex((row) => !readHandle(row));
      const row = draft.handles[position];
      setRefused(row?.id ?? null);
      if (row) return position;
      void send();
      return null;
    },
    discard: () => {
      if (!isSaving) setChanges(null);
    },
  };
}
