"use client";
/**
 * The deck toolbar's one control that folds or opens every group at once
 * (I-37 requirement 3.1).
 *
 * @module deck/FoldAllGroupsButton
 */
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { ToolbarToggle } from "@/components/deck/ToolbarToggle";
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

  return (
    <ToolbarToggle
      icon={allFolded ? ChevronsUpDown : ChevronsDownUp}
      label={t(allFolded ? "expandAll" : "collapseAll")}
      onClick={() => setGroupsFolded(deckId, groupKeys, !allFolded)}
    />
  );
}
