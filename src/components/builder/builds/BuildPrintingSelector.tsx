"use client";
/**
 * The printing selector for a card of a build.
 *
 * Deck building (ui), loaded with `BuildScreen`. The printing chosen is the player's own choice, so
 * no rule changes it later (I-57 2.1).
 *
 * @module builder/builds/BuildPrintingSelector
 */
import { PrintingSelectorModalSlot } from "@/components/card/PrintingSelectorModalSlot";
import { deckCardOf } from "@/lib/deck/builds/build-deck";
import type { BuildCard } from "@/lib/deck/builds/build-rows";
import { asCatalogCard } from "@/lib/deck/catalog-card";
import { printingColumns } from "@/lib/deck/store-card-faces";

/** Props of {@link BuildPrintingSelector}. */
export interface BuildPrintingSelectorProps {
  readonly card: BuildCard;
  /** Hears the card in the printing chosen, unless it is the one it has. */
  readonly onChange: (card: BuildCard) => void;
  readonly onClose: () => void;
}

/** The selector, open while mounted. */
export function BuildPrintingSelector({
  card,
  onChange,
  onClose,
}: BuildPrintingSelectorProps) {
  return (
    <PrintingSelectorModalSlot
      card={asCatalogCard(deckCardOf(card, card.scryfallId))}
      onSelect={(printing) => {
        if (printing.id === card.scryfallId) return;
        onChange({ ...card, ...printingColumns(printing, "explicit") });
      }}
      onClose={onClose}
    />
  );
}
