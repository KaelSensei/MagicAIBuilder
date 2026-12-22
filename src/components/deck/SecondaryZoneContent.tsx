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
import React, { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { CardImage } from "@/components/card/CardImage";
import { CardListItem } from "@/components/card/CardListItem";
import { PHONE_ROW_TARGETS_CLASS } from "@/components/card/row-icon-button";
import { BulkSelectBar } from "@/components/deck/BulkSelectBar";
import { GridCardOwnershipBadge } from "@/components/deck/GridCardOwnershipBadge";
import { gridColsClass } from "@/components/deck/grid-cols";
import { cn } from "@/components/ui/utils";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck, DeckCard, DeckZone } from "@/lib/deck/types";

/**
 * The box that picks a card for the zone's bulk actions, in a grid tile and in
 * a list row: 24 px, and 32 px on a touch screen, as the zone's remove buttons
 * (WCAG 2.2 SC 2.5.8, https://www.w3.org/TR/WCAG22/#target-size-minimum,
 * read 2026-12-04).
 */
const SELECT_BOX_CLASS =
  "flex h-6 w-6 [@media(hover:none)]:h-8 [@media(hover:none)]:w-8 items-center justify-center rounded border-2 transition-all";

/**
 * An unpressed box is hidden at rest and shows on keyboard focus and on
 * screens without hover, where a box revealed by hover alone never appears
 * (WCAG 2.2 SC 2.4.7, https://www.w3.org/TR/WCAG22/#focus-visible, read
 * 2026-12-04). The caller adds how the card's hover reveals it.
 */
const UNPRESSED_SELECT_BOX_CLASS =
  "opacity-0 focus-visible:opacity-100 [@media(hover:none)]:opacity-100";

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

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [lastSelected, setLastSelected] = useState<string | null>(null);

  const toggleSelect = useCallback(
    (id: string, shiftKey = false) => {
      setSelected((prev) => {
        const next = new Set(prev);
        if (shiftKey && lastSelected) {
          // Range select: toggle all cards between lastSelected and id
          const ids = cards.map((c) => c.id);
          const a = ids.indexOf(lastSelected);
          const b = ids.indexOf(id);
          const [from, to] = a <= b ? [a, b] : [b, a];
          for (let i = from; i <= to; i++) {
            if (next.has(ids[i])) next.delete(ids[i]);
            else next.add(ids[i]);
          }
        } else if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });
      setLastSelected(id);
    },
    [cards, lastSelected]
  );

  const handleSelectAll = useCallback(() => {
    setSelected(new Set(cards.map((c) => c.id)));
  }, [cards]);

  const handleDeselectAll = useCallback(() => {
    setSelected(new Set());
  }, []);

  const handleBulkMove = useCallback(
    async (targetZone: DeckZone) => {
      const ids = [...selected];
      setSelected(new Set());
      setLastSelected(null);
      await bulkMoveToZone(ids, targetZone);
    },
    [selected, bulkMoveToZone]
  );

  const handleBulkDelete = useCallback(async () => {
    const ids = [...selected];
    setSelected(new Set());
    setLastSelected(null);
    await bulkRemoveCards(ids);
  }, [selected, bulkRemoveCards]);

  const handleSingleRemove = useCallback(
    (id: string) => {
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      onRemoveCard(id);
    },
    [onRemoveCard]
  );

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
          const isSelected = selected.has(card.id);
          return (
            <div key={card.id} className="relative group/card">
              {/* Selection box: one name, its state in aria-pressed (WAI-ARIA APG button pattern). */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleSelect(card.id, e.shiftKey);
                }}
                className={cn(
                  SELECT_BOX_CLASS,
                  "absolute top-1 right-1 z-20",
                  isSelected
                    ? "border-[var(--accent)] bg-[var(--accent)] opacity-100"
                    : [
                        UNPRESSED_SELECT_BOX_CLASS,
                        "border-white/60 bg-black/40 group-hover/card:opacity-100",
                      ]
                )}
                aria-label={t("actions.selectCard", { name: card.name })}
                aria-pressed={isSelected}
              >
                {isSelected && (
                  <span className="text-[var(--on-accent)] text-xs font-bold leading-none">
                    ✓
                  </span>
                )}
              </button>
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
          const isSelected = selected.has(card.id);
          return (
            <div
              key={card.id}
              className={cn(
                "flex items-center gap-1 group/zone rounded transition-colors max-sm:flex-wrap",
                isSelected && "bg-[var(--accent)]/8"
              )}
            >
              {/* Selection box, as the grid tile's. */}
              <button
                type="button"
                onClick={(e) => toggleSelect(card.id, e.shiftKey)}
                className={cn(
                  SELECT_BOX_CLASS,
                  "shrink-0 ml-1",
                  // The box keeps its size; the area around it takes the tap.
                  "max-sm:[@media(pointer:coarse)]:relative max-sm:[@media(pointer:coarse)]:after:absolute max-sm:[@media(pointer:coarse)]:after:-inset-2",
                  isSelected
                    ? "border-[var(--accent)] bg-[var(--accent)]"
                    : [
                        UNPRESSED_SELECT_BOX_CLASS,
                        "border-[var(--border)] group-hover/zone:opacity-100",
                      ]
                )}
                aria-label={t("actions.selectCard", { name: card.name })}
                aria-pressed={isSelected}
              >
                {isSelected && (
                  <span className="text-[var(--on-accent)] text-xs font-bold leading-none">
                    ✓
                  </span>
                )}
              </button>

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
        selectedCount={selected.size}
        totalCount={cards.length}
        moveTargets={bulkMoveTargets}
        onSelectAll={handleSelectAll}
        onDeselectAll={handleDeselectAll}
        onBulkMove={handleBulkMove}
        onBulkDelete={handleBulkDelete}
      />
      <DroppableZone zone={zone}>{content}</DroppableZone>
    </div>
  );
}
