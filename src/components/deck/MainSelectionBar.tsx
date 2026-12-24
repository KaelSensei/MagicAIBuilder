"use client";
/**
 * The selection bar of the main deck: moves the ticked cards to the Sideboard
 * or to Considering, files them under a category, or removes them, each as one
 * change to undo (I-37 requirement 5.2).
 *
 * Deck building (ui). `MainZoneToolbar` shows it while the player selects, and
 * loads it in a chunk of its own (I-71 slice 7).
 *
 * @module deck/MainSelectionBar
 */
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { BulkCategoryButton } from "@/components/deck/BulkCategoryButton";
import { BulkSelectBar } from "@/components/deck/BulkSelectBar";
import type { MainDeckSelection } from "@/hooks/useMainDeckSelection";
import { useToastStore } from "@/hooks/useToast";
import { copiesOf } from "@/lib/deck/counted-copies";
import { useDeckStore } from "@/lib/deck/store";
import type { CardCategory, DeckCard } from "@/lib/deck/types";

export interface MainSelectionBarProps {
  readonly selection: MainDeckSelection;
  /** The main deck's rows the player can tick: the ones the filter keeps. */
  readonly cards: readonly DeckCard[];
  readonly onDone: () => void;
  readonly selectAllRef: RefObject<HTMLButtonElement | null>;
}

/** The bar. The selection goes on after an action, with no card ticked. */
export function MainSelectionBar({
  selection,
  cards,
  onDone,
  selectAllRef,
}: MainSelectionBarProps) {
  const t = useTranslations("builder.zones");
  const tFiled = useTranslations("builder.selection");
  const tCategory = useTranslations("builder.categories");
  const bulkMoveToZone = useDeckStore((state) => state.bulkMoveToZone);
  const bulkSetCategory = useDeckStore((state) => state.bulkSetCategory);
  const bulkRemoveCards = useDeckStore((state) => state.bulkRemoveCards);
  /** Hands the ticked cards over, and unticks them. */
  const take = (): readonly string[] => {
    selection.clear();
    return [...selection.ids];
  };

  /** Files the ticked cards, and says so once saved: they may leave the screen. */
  const file = async (category: CardCategory): Promise<void> => {
    const count = await bulkSetCategory(take(), category);
    if (count === 0) return;
    useToastStore
      .getState()
      .add(
        "success",
        tFiled("filed", { count, category: tCategory(category) })
      );
  };

  const selectedCount = copiesOf(
    cards.filter(({ id }) => selection.ids.has(id))
  );

  return (
    <BulkSelectBar
      selectedCount={selectedCount}
      totalCount={copiesOf(cards)}
      moveTargets={[
        { zone: "sideboard", label: `→ ${t("sideboard")}` },
        { zone: "maybeboard", label: `→ ${t("considering")}` },
      ]}
      onSelectAll={selection.selectAll}
      onDeselectAll={selection.clear}
      onBulkMove={(zone) => void bulkMoveToZone(take(), zone)}
      onBulkDelete={() => void bulkRemoveCards(take())}
      onDone={onDone}
      selectAllRef={selectAllRef}
    >
      <BulkCategoryButton
        disabled={selectedCount === 0}
        onChoose={(category) => {
          void file(category);
          // With no card ticked, the button can no longer hold the focus.
          selectAllRef.current?.focus();
        }}
      />
    </BulkSelectBar>
  );
}
