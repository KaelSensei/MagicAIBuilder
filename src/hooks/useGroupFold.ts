"use client";
/**
 * One deck group's fold, as this browser remembers it for the deck (I-37
 * requirement 3.1).
 *
 * @module hooks/useGroupFold
 */
import { useCallback } from "react";
import {
  isGroupFolded,
  useDeckViewPreferencesStore,
} from "@/lib/ui/deck-view-preferences";

/** Whether the group is folded, and the switch that folds or opens it. */
export interface GroupFold {
  readonly folded: boolean;
  readonly toggle: () => void;
}

/**
 * Reads and switches the fold of one group. The caller renders again only when
 * this group's own fold changes.
 *
 * @param deckId - the deck the group belongs to
 * @param groupKey - the group's key, as `groupCards` returns it
 */
export function useGroupFold(deckId: string, groupKey: string): GroupFold {
  const folded = useDeckViewPreferencesStore((state) =>
    isGroupFolded(state, deckId, groupKey)
  );
  const setGroupsFolded = useDeckViewPreferencesStore(
    (state) => state.setGroupsFolded
  );
  const toggle = useCallback(
    () => setGroupsFolded(deckId, [groupKey], !folded),
    [setGroupsFolded, deckId, groupKey, folded]
  );
  return { folded, toggle };
}
