"use client";
/**
 * The selection bar of the main deck: moves the ticked cards to the Sideboard
 * or to Considering, or removes them, each as one change to undo (I-37
 * requirement 5.2).
 *
 * Deck building (ui). `MainZoneToolbar` shows it while the player selects.
 *
 * @module deck/MainSelectionBar
 */
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { BulkSelectBar } from "@/components/deck/BulkSelectBar";
import type { MainDeckSelection } from "@/hooks/useMainDeckSelection";
import { copiesOf } from "@/lib/deck/counted-copies";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";

interface MainSelectionBarProps {
  readonly selection: MainDeckSelection;
  /** The main deck's rows the player can tick: the ones the filter keeps. */
  readonly cards: readonly DeckCard[];
  readonly onDone: () => void;
  readonly selectAllRef: RefObject<HTMLButtonElement | null>;
}

/** The bar. The selection goes on after a move or a removal, with no card ticked. */
export function MainSelectionBar({
  selection,
  cards,
  onDone,
  selectAllRef,
}: MainSelectionBarProps) {
  const t = useTranslations("builder.zones");
  const bulkMoveToZone = useDeckStore((state) => state.bulkMoveToZone);
  const bulkRemoveCards = useDeckStore((state) => state.bulkRemoveCards);
  /** Hands the ticked cards over, and unticks them. */
  const take = (): readonly string[] => {
    selection.clear();
    return [...selection.ids];
  };

  return (
    <BulkSelectBar
      selectedCount={copiesOf(cards.filter(({ id }) => selection.ids.has(id)))}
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
    />
  );
}
