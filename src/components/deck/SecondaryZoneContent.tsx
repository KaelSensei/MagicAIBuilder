"use client";
/**
 * The sideboard and considering (maybeboard) zones.
 *
 * Split out of `DeckEditor` — everything it needs arrives as props, so the cut
 * needed no prop threading. `DroppableZone` came with it because nothing else
 * used it; `gridColsClass` did not, because the main zone shares it.
 *
 * @module deck/SecondaryZoneContent
 */

import { useDroppable } from "@dnd-kit/core";
import { zoneBodyId } from "@/lib/deck/drop-targets";
import React, { useMemo } from "react";
import { useTranslations } from "next-intl";
import { CardImage } from "@/components/card/CardImage";
import { CardListItem } from "@/components/card/CardListItem";
import { PHONE_ROW_TARGETS_CLASS } from "@/components/card/row-icon-button";
import { BulkSelectBar } from "@/components/deck/BulkSelectBar";
import { CardSelectBox } from "@/components/deck/CardSelectBox";
import { GridCardOwnershipBadge } from "@/components/deck/GridCardOwnershipBadge";
import { gridColsClass } from "@/components/deck/grid-cols";
import { cn } from "@/components/ui/utils";
import { useCardSelection } from "@/hooks/useCardSelection";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck, DeckCard, DeckZone } from "@/lib/deck/types";

function DroppableZone({
  zone,
  children,
}: {
  readonly zone: "sideboard" | "maybeboard";
  readonly children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: zoneBodyId(zone) });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "min-h-24 rounded outline outline-2 outline-offset-[-2px] transition-colors",
        isOver ? "bg-[var(--accent)]/10 outline-[var(--accent)]" : "outline-transparent"
      )}
    >
      {children}
    </div>
  );
}

/**
 * The card catalogue's name for moving one card to a zone. Each move button
 * names its card, so a screen reader listing the zone's buttons can tell them
 * apart (I-04, AC-04-08; WCAG 2.2 SC 2.4.6). Each name holds the button's
 * visible label ("→ Main" in "Move Sol Ring to Main Deck"), so a speech user
 * can still say it (SC 2.5.3, https://www.w3.org/TR/WCAG22/#label-in-name,
 * read 2026-12-06).
 */
type NamedMoveKey =
  | "moveNamedToMain"
  | "moveNamedToSideboard"
  | "moveNamedToMaybeboard";

export interface SecondaryZoneContentProps {
  readonly zone: "sideboard" | "maybeboard";
  readonly cards: Deck["cards"];
  readonly viewMode: "grid" | "list";
  readonly gridCols: number;
  readonly onRemoveCard: (id: string) => void;
  readonly onCardClick?: (card: DeckCard) => void;
  readonly moveCardToZone: (id: string, zone: DeckZone) => void;
}

export function SecondaryZoneContent({
  zone,
  cards,
  viewMode,
  gridCols,
  onRemoveCard,
  onCardClick,
  moveCardToZone,
}: SecondaryZoneContentProps) {
  const t = useTranslations("builder");
  const tCard = useTranslations("card");

  const moveTargets = useMemo(() => {
    const targets: Record<
      "sideboard" | "maybeboard",
      ReadonlyArray<{
        zone: DeckZone;
        label: string;
        title: string;
        namedKey: NamedMoveKey;
      }>
    > = {
      sideboard: [
        {
          zone: "main",
          label: `→ ${t("zones.main")}`,
          title: t("zoneMoveTargets.toMain"),
          namedKey: "moveNamedToMain",
        },
        {
          zone: "maybeboard",
          label: `→ ${t("zones.considering")}`,
          title: t("zoneMoveTargets.toMaybeboard"),
          namedKey: "moveNamedToMaybeboard",
        },
      ],
      maybeboard: [
        {
          zone: "main",
          label: `→ ${t("zones.main")}`,
          title: t("zoneMoveTargets.toMain"),
          namedKey: "moveNamedToMain",
        },
        {
          zone: "sideboard",
          label: `→ ${t("zones.sideboard")}`,
          title: t("zoneMoveTargets.toSideboard"),
          namedKey: "moveNamedToSideboard",
        },
      ],
    };
    return targets[zone];
  }, [zone, t]);
  const bulkMoveToZone = useDeckStore((s) => s.bulkMoveToZone);
  const bulkRemoveCards = useDeckStore((s) => s.bulkRemoveCards);

  const selection = useCardSelection(cards.map((card) => card.id));

  const handleBulkMove = async (targetZone: DeckZone) => {
    const ids = [...selection.ids];
    selection.clear();
    await bulkMoveToZone(ids, targetZone);
  };

  const handleBulkDelete = async () => {
    const ids = [...selection.ids];
    selection.clear();
    await bulkRemoveCards(ids);
  };

  const handleSingleRemove = (id: string) => {
    if (selection.ids.has(id)) selection.toggle(id, false);
    onRemoveCard(id);
  };

  const bulkMoveTargets = moveTargets.map(({ zone: z, label }) => ({
    zone: z,
    label,
  }));

  let content: React.ReactNode;

  if (cards.length === 0) {
    content = (
      <div className="flex items-center justify-center h-24 text-[var(--text-secondary)] text-xs italic">
        {t(`zoneEmpty.${zone}`)}
      </div>
    );
  } else if (viewMode === "grid") {
    content = (
      <div className={gridColsClass(gridCols)}>
        {cards.map((card) => {
          const isSelected = selection.ids.has(card.id);
          return (
            <div key={card.id} className="relative group/card">
              <CardSelectBox
                cardName={card.name}
                isSelected={isSelected}
                onToggle={(extend) => selection.toggle(card.id, extend)}
                className="absolute top-1 right-1 z-20"
                unpressedClassName="border-white/60 bg-black/40 group-hover/card:opacity-100"
              />
              {/* Highlight ring when selected */}
              {isSelected && (
                <div className="absolute inset-0 rounded ring-2 ring-[var(--accent)] z-10 pointer-events-none" />
              )}
              <CardImage
                imageUri={card.imageUri}
                largeUri={card.imageUri}
                name={card.name}
                manaCost={card.manaCost}
                cmc={card.cmc}
                showOverlay={!card.cardFaces}
                zoomOnHover={false}
                className="w-full cursor-pointer"
                onClick={() => onCardClick?.(card)}
                cardFaces={card.cardFaces}
                isFlexibleLand={card.isFlexibleLand}
              />
              {/* The tile holds nothing under the image, so it positions the badge itself. */}
              <GridCardOwnershipBadge card={card} />
              {/* Shown on hover, on keyboard focus and on screens without hover;
                  24 px, 32 px on touch, as the command zone's removes (WCAG 2.2 SC 2.4.7, 2.5.8). */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSingleRemove(card.id);
                }}
                className="absolute top-1 left-1 opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity bg-red-600/80 hover:bg-red-600 text-white rounded-full h-6 w-6 [@media(hover:none)]:h-8 [@media(hover:none)]:w-8 flex items-center justify-center text-xs shadow-lg z-10"
                aria-label={t("actions.removeCard", { name: card.name })}
              >
                ×
              </button>
              <div className="absolute bottom-1 left-1 right-1 z-20 flex flex-wrap gap-1 opacity-0 group-hover/card:opacity-100 group-focus-within/card:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
                {moveTargets.map(({ zone: targetZone, label, title, namedKey }) => (
                  <button
                    type="button"
                    key={targetZone}
                    onClick={() => moveCardToZone(card.id, targetZone)}
                    className="min-h-8 rounded bg-black/80 px-1.5 py-1 text-[0.6875rem] text-white hover:bg-black"
                    aria-label={tCard(namedKey, { name: card.name })}
                    title={title}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  } else {
    content = (
      <>
        {cards.map((card) => {
          const isSelected = selection.ids.has(card.id);
          return (
            <div
              key={card.id}
              className={cn(
                "flex items-center gap-1 group/zone rounded transition-colors max-sm:flex-wrap",
                isSelected && "bg-[var(--accent)]/8"
              )}
            >
              <CardSelectBox
                cardName={card.name}
                isSelected={isSelected}
                onToggle={(extend) => selection.toggle(card.id, extend)}
                // The box keeps its size; the area around it takes the tap.
                className="shrink-0 ml-1 max-sm:[@media(pointer:coarse)]:relative max-sm:[@media(pointer:coarse)]:after:absolute max-sm:[@media(pointer:coarse)]:after:-inset-2"
                unpressedClassName="border-[var(--border)] group-hover/zone:opacity-100"
              />

              {/* On a phone the moves go under the row, so the name keeps its width. */}
              <div className="flex-1 min-w-0 max-sm:basis-[calc(100%-4rem)]">
                <CardListItem card={card} onRemove={handleSingleRemove} />
              </div>
              <div
                className={cn(
                  "shrink-0 flex gap-0.5 opacity-0 group-hover/zone:opacity-100 group-focus-within/zone:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity",
                  "max-sm:basis-full max-sm:flex-wrap max-sm:justify-end",
                  PHONE_ROW_TARGETS_CLASS
                )}
              >
                {moveTargets.map(({ zone: z, label, title, namedKey }) => (
                  <button
                    type="button"
                    key={z}
                    onClick={() => moveCardToZone(card.id, z)}
                    className="min-h-8 text-[0.6875rem] px-1 py-0.5 rounded border border-[var(--line)] hover:border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    aria-label={tCard(namedKey, { name: card.name })}
                    title={title}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <BulkSelectBar
        selectedCount={selection.ids.size}
        totalCount={cards.length}
        moveTargets={bulkMoveTargets}
        onSelectAll={selection.selectAll}
        onDeselectAll={selection.clear}
        onBulkMove={handleBulkMove}
        onBulkDelete={handleBulkDelete}
      />
      <DroppableZone zone={zone}>{content}</DroppableZone>
    </div>
  );
}
