"use client";
/**
 * The deck toolbar's one control that folds or opens every group at once
 * (I-37 requirement 3.1).
 *
 * @module deck/FoldAllGroupsButton
 */
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  isGroupFolded,
  useDeckViewPreferencesStore,
} from "@/lib/ui/deck-view-preferences";

interface FoldAllGroupsButtonProps {
  readonly deckId: string;
  /** The keys of the groups on screen. */
  readonly groupKeys: readonly string[];
}

/**
 * "Collapse all" while any group is open, "Expand all" once they are all
 * folded. Renders nothing when the deck shows no group.
 */
export function FoldAllGroupsButton({
  deckId,
  groupKeys,
}: FoldAllGroupsButtonProps) {
  const t = useTranslations("builder.groups");
  const allFolded = useDeckViewPreferencesStore((state) =>
    groupKeys.every((key) => isGroupFolded(state, deckId, key))
  );
  const setGroupsFolded = useDeckViewPreferencesStore(
    (state) => state.setGroupsFolded
  );
  if (groupKeys.length === 0) return null;

  const Icon = allFolded ? ChevronsUpDown : ChevronsDownUp;
  return (
    <button
      type="button"
      onClick={() => setGroupsFolded(deckId, groupKeys, !allFolded)}
      className="flex min-h-6 items-center gap-1 rounded px-2 max-sm:px-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11"
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {t(allFolded ? "expandAll" : "collapseAll")}
    </button>
  );
}
