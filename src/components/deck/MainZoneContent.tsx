"use client";
/**
 * The main deck zone: the commander banner row, then the 99 as a sortable
 * list or a grid, grouped by category or by whatever the toolbar selected.
 *
 * Split out of `DeckEditor` with its whole drag-and-drop chain —
 * `DraggableDeckCard`, `GenericGroup`, `DroppableCategory` and
 * `getDropZoneClass` were used by nothing else, so they travel together
 * rather than being left behind as orphans in the parent.
 *
 * @module deck/MainZoneContent
 */

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronRight, GripVertical, Layers } from "lucide-react";
import React, { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { CardImage } from "@/components/card/CardImage";
import { CardListItem } from "@/components/card/CardListItem";
import { ColorIdentityViolationLabel } from "@/components/deck/ColorIdentityViolationLabel";
import { GridZoneCard } from "@/components/deck/GridZoneCard";
import { GroupPriceSubtotal } from "@/components/deck/GroupPriceSubtotal";
import { RulebreakerAdmissionNote } from "@/components/deck/RulebreakerAdmissionNote";
import { gridColsClass } from "@/components/deck/grid-cols";
import { cn } from "@/components/ui/utils";
import {
  isCompanionOutsideColorIdentity,
  rulebreakerAdmissions,
} from "@/lib/deck/color-identity";
import type { CardGroup } from "@/lib/deck/sort";
import type { Deck, DeckCard, CardCategory } from "@/lib/deck/types";
import type { RulebreakerAdmission } from "@/modules/format-rules";

const CARD_CATEGORIES: readonly CardCategory[] = [
  "creature", "instant", "sorcery", "artifact", "enchantment", "planeswalker",
  "land", "ramp", "draw", "removal", "boardWipe", "winCondition", "protection", "other",
];

interface CategorySectionProps {
  readonly category: CardCategory;
  readonly cards: Deck["cards"];
  readonly onRemoveCard: (id: string) => void;
  readonly onMoveToMaybeboard?: (id: string) => void;
  readonly onMoveToSideboard?: (id: string) => void;
  readonly onChangeCategory?: (id: string, category: CardCategory) => void;
}

/** What a list row shows of its card's colour identity, by row id. */
interface RowIdentityProps {
  readonly violationCardIds: ReadonlySet<string>;
  /** The off-identity cards a rulebreaker commander admits (CR 903.5e) */
  readonly admissions: ReadonlyMap<string, RulebreakerAdmission>;
}

// Draggable card list item (for intra-deck category drag)
function DraggableDeckCard({
  card,
  onRemove,
  onMoveToMaybeboard,
  onMoveToSideboard,
  onChangeCategory,
  isColorIdentityViolation = false,
  admission,
}: {
  readonly card: DeckCard;
  readonly onRemove: (id: string) => void;
  readonly onMoveToMaybeboard?: (id: string) => void;
  readonly onMoveToSideboard?: (id: string) => void;
  readonly onChangeCategory?: (id: string, category: CardCategory) => void;
  readonly isColorIdentityViolation?: boolean;
  readonly admission?: RulebreakerAdmission;
}) {
  const t = useTranslations("builder");
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `deck-card-${card.id}`,
    data: { cardId: card.id, sourceCategory: card.category },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center group/drag"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="p-1 cursor-grab active:cursor-grabbing text-[var(--text-secondary)] opacity-0 group-hover/drag:opacity-50 hover:!opacity-100 focus-visible:opacity-100 transition-opacity shrink-0"
        aria-label={t("actions.dragToReorder")}
      >
        <GripVertical className="w-3 h-3" />
      </button>
      {onChangeCategory && (
        <details className="relative shrink-0">
          <summary
            aria-label={t("actions.changeCategoryFor", { name: card.name })}
            className="flex h-7 w-7 cursor-pointer list-none items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] [&::-webkit-details-marker]:hidden"
          >
            <Layers className="h-3.5 w-3.5" />
          </summary>
          <div className="absolute right-0 top-full z-30 mt-1 min-w-40 rounded-md border border-[var(--border)] bg-[var(--surface)] p-2 shadow-xl">
            <label className="sr-only" htmlFor={`category-${card.id}`}>
              {t("actions.changeCategoryFor", { name: card.name })}
            </label>
            <select
              id={`category-${card.id}`}
              value={card.category}
              onChange={(event) => {
                const category = CARD_CATEGORIES.find(
                  (candidate) => candidate === event.currentTarget.value
                );
                if (category) onChangeCategory(card.id, category);
              }}
              className="w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm text-[var(--text-primary)]"
            >
              {CARD_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {t(`categories.${category}`)}
                </option>
              ))}
            </select>
          </div>
        </details>
      )}
      <div className="flex-1 min-w-0">
        <CardListItem
          card={card}
          onRemove={onRemove}
          onMoveToMaybeboard={onMoveToMaybeboard}
          onMoveToSideboard={onMoveToSideboard}
          showNotes
          className={cn(
            isColorIdentityViolation &&
              "ring-1 ring-red-500/60 bg-red-500/5 opacity-80 hover:opacity-100"
          )}
        />
      </div>
      <ColorIdentityViolationLabel
        isViolation={isColorIdentityViolation}
        className="block max-w-36 shrink-0"
      />
      <RulebreakerAdmissionNote admission={admission} cardName={card.name} />
    </div>
  );
}

// Generic collapsible group (for CMC/color groupings that don't map to a DnD category)
function GenericGroup({
  label,
  cards,
  onRemoveCard,
  onMoveToMaybeboard,
  onMoveToSideboard,
  onChangeCategory,
  violationCardIds,
  admissions,
}: RowIdentityProps & {
  readonly label: string;
  readonly cards: Deck["cards"];
  readonly onRemoveCard: (id: string) => void;
  readonly onMoveToMaybeboard?: (id: string) => void;
  readonly onMoveToSideboard?: (id: string) => void;
  readonly onChangeCategory?: (id: string, category: CardCategory) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="mb-2">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-[var(--surface-hover)] transition-colors group"
      >
        {collapsed ? (
          <ChevronRight className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
        )}
        <span className="text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wide">
          {label}
        </span>
        <span className="text-xs text-[var(--text-secondary)] ml-auto">
          {cards.reduce((sum, c) => sum + c.quantity, 0)}
        </span>
        <GroupPriceSubtotal cards={cards} />
      </button>
      {!collapsed && (
        <div className="pl-1">
          {cards.map((card) => (
            <DraggableDeckCard
              key={card.id}
              card={card}
              onRemove={onRemoveCard}
              onMoveToMaybeboard={onMoveToMaybeboard}
              onMoveToSideboard={onMoveToSideboard}
              onChangeCategory={onChangeCategory}
              isColorIdentityViolation={violationCardIds.has(card.id)}
              admission={admissions.get(card.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function getDropZoneClass(isOver: boolean, isEmpty: boolean): string {
  return cn(
    "rounded outline outline-2 outline-offset-[-2px]",
    isEmpty ? "min-h-8 border border-dashed border-[var(--border)]" : "min-h-2",
    isOver ? "bg-[var(--accent)]/10 outline-[var(--accent)]" : "outline-transparent"
  );
}


function DroppableCategory({
  category,
  cards,
  onRemoveCard,
  onMoveToMaybeboard,
  onMoveToSideboard,
  onChangeCategory,
  violationCardIds,
  admissions,
}: CategorySectionProps & RowIdentityProps) {
  const t = useTranslations("builder");
  const [collapsed, setCollapsed] = useState(false);
  const { setNodeRef, isOver } = useDroppable({
    id: `deck-category-${category}`,
    data: { category },
  });

  const cardIds = cards.map((c) => `deck-card-${c.id}`);
  const label = t(`categories.${category}`);

  return (
    <div className="mb-2">
      {/* Category header */}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-[var(--surface-hover)] transition-colors group"
      >
        {collapsed ? (
          <ChevronRight className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
        )}
        <span className="text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wide">
          {label}
        </span>
        <span className="text-xs text-[var(--text-secondary)] ml-auto">
          {cards.reduce((sum, c) => sum + c.quantity, 0)}
        </span>
        <GroupPriceSubtotal cards={cards} />
      </button>

      {/* Droppable area — always rendered so drag targets exist even when empty */}
      {!collapsed && (
        <div
          ref={setNodeRef}
          className={cn(
            "pl-1 rounded transition-colors",
            getDropZoneClass(isOver, cards.length === 0)
          )}
        >
          <SortableContext
            items={cardIds}
            strategy={verticalListSortingStrategy}
          >
            {cards.map((card) => (
              <DraggableDeckCard
                key={card.id}
                card={card}
                onRemove={onRemoveCard}
                onMoveToMaybeboard={onMoveToMaybeboard}
                onMoveToSideboard={onMoveToSideboard}
                onChangeCategory={onChangeCategory}
                isColorIdentityViolation={violationCardIds.has(card.id)}
                admission={admissions.get(card.id)}
              />
            ))}
          </SortableContext>
          {cards.length === 0 && (
            <div
              className={cn(
                "py-2 text-center text-xs",
                isOver ? "text-[var(--accent-text)]" : "invisible"
              )}
            >
              {t("dropToMove", { label })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}


// ─── Grid class helper ────────────────────────────────────────────────────────

// ─── Main zone sub-component ──────────────────────────────────────────────────

export interface MainZoneContentProps {
  readonly deck: Deck;
  readonly mainCards: Deck["cards"];
  readonly viewMode: "grid" | "list";
  readonly gridCols: number;
  readonly cardGroups: CardGroup[];
  readonly violationCardIds: ReadonlySet<string>;
  readonly onRemoveCard: (id: string) => void;
  readonly onCardClick?: (card: DeckCard) => void;
  readonly clearCommander: () => void;
  readonly setPartner: (p: null) => void;
  readonly clearCompanion: () => void;
  readonly onMoveToMaybeboard?: (id: string) => void;
  readonly onMoveToSideboard?: (id: string) => void;
  readonly onChangeCategory?: (id: string, category: CardCategory) => void;
}

export function MainZoneContent({
  deck,
  mainCards,
  viewMode,
  gridCols,
  cardGroups,
  violationCardIds,
  onRemoveCard,
  onCardClick,
  clearCommander,
  setPartner,
  clearCompanion,
  onMoveToMaybeboard,
  onMoveToSideboard,
  onChangeCategory,
}: MainZoneContentProps) {
  const t = useTranslations("builder");
  const admissions = useMemo(() => rulebreakerAdmissions(deck), [deck]);
  if (viewMode === "grid") {
    return (
      <div className={gridColsClass(gridCols)}>
        {deck.commander && (
          <div className="relative group/card">
            <CardImage
              imageUri={deck.commander.imageUri}
              largeUri={deck.commander.imageUri}
              name={deck.commander.name}
              manaCost={deck.commander.manaCost}
              cmc={deck.commander.cmc}
              showOverlay={!deck.commander.cardFaces}
              zoomOnHover={false}
              className="w-full ring-2 ring-yellow-400/70 rounded-[4%] cursor-pointer"
              onClick={() => onCardClick?.(deck.commander!)}
              cardFaces={deck.commander.cardFaces}
              isFlexibleLand={deck.commander.isFlexibleLand}
            />
            <div className="absolute bottom-1 left-1 bg-yellow-400/90 text-black text-[9px] font-bold px-1 rounded leading-tight">
              {t("badges.cmd")}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                clearCommander();
              }}
              className="absolute top-1 left-1 opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity bg-red-600/80 hover:bg-red-600 text-white rounded-full h-6 w-6 [@media(hover:none)]:h-8 [@media(hover:none)]:w-8 flex items-center justify-center text-xs shadow-lg z-10"
              aria-label={t("actions.removeCommander")}
              title={t("actions.removeCommander")}
            >
              ×
            </button>
          </div>
        )}
        {deck.partner && deck.partner.name !== deck.commander?.name && (
          <div className="relative group/card">
            <CardImage
              imageUri={deck.partner.imageUri}
              largeUri={deck.partner.imageUri}
              name={deck.partner.name}
              manaCost={deck.partner.manaCost}
              cmc={deck.partner.cmc}
              showOverlay={!deck.partner.cardFaces}
              zoomOnHover={false}
              className="w-full ring-2 ring-yellow-400/70 rounded-[4%] cursor-pointer"
              onClick={() => onCardClick?.(deck.partner!)}
              cardFaces={deck.partner.cardFaces}
              isFlexibleLand={deck.partner.isFlexibleLand}
            />
            <div className="absolute bottom-1 left-1 bg-yellow-400/90 text-black text-[9px] font-bold px-1 rounded leading-tight">
              {t("badges.cmd")}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPartner(null);
              }}
              className="absolute top-1 left-1 opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity bg-red-600/80 hover:bg-red-600 text-white rounded-full h-6 w-6 [@media(hover:none)]:h-8 [@media(hover:none)]:w-8 flex items-center justify-center text-xs shadow-lg z-10"
              aria-label={t("actions.removePartner")}
              title={t("actions.removePartner")}
            >
              ×
            </button>
          </div>
        )}
        {deck.companion &&
          (() => {
            const companionViolation = isCompanionOutsideColorIdentity(deck);
            return (
              <div className="relative group/card">
                <CardImage
                  imageUri={deck.companion.imageUri}
                  largeUri={deck.companion.imageUri}
                  name={deck.companion.name}
                  manaCost={deck.companion.manaCost}
                  cmc={deck.companion.cmc}
                  showOverlay={!deck.companion.cardFaces}
                  zoomOnHover={false}
                  className={`w-full ring-2 rounded-[4%] cursor-pointer ${companionViolation ? "ring-red-500/70 opacity-70 hover:opacity-100" : "ring-teal-400/75"}`}
                  onClick={() => onCardClick?.(deck.companion!)}
                  cardFaces={deck.companion.cardFaces}
                  isFlexibleLand={deck.companion.isFlexibleLand}
                />
                <div
                  className={`absolute bottom-1 left-1 text-black text-[8px] font-bold px-1 rounded leading-tight ${companionViolation ? "bg-red-500/90" : "bg-teal-500/90"}`}
                >
                  {t("badges.comp")}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearCompanion();
                  }}
                  className="absolute top-1 left-1 opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity bg-red-600/80 hover:bg-red-600 text-white rounded-full h-6 w-6 [@media(hover:none)]:h-8 [@media(hover:none)]:w-8 flex items-center justify-center text-xs shadow-lg z-10"
                  aria-label={t("actions.removeCompanion")}
                  title={t("actions.removeCompanion")}
                >
                  ×
                </button>
              </div>
            );
          })()}
        {mainCards.map((card) => (
          <GridZoneCard
            key={card.id}
            card={card}
            isViolation={violationCardIds.has(card.id)}
            admission={admissions.get(card.id)}
            onRemoveCard={onRemoveCard}
            onCardClick={onCardClick}
            onMoveToMaybeboard={onMoveToMaybeboard}
            onMoveToSideboard={onMoveToSideboard}
            onChangeCategory={onChangeCategory}
          />
        ))}
        {!deck.commander && mainCards.length === 0 && (
          <div className="col-span-4 flex items-center justify-center h-32 text-[var(--text-secondary)] text-sm">
            {t("noCardsYet")}
          </div>
        )}
      </div>
    );
  }

  // List view: render sorted + grouped sections
  return (
    <>
      {cardGroups.map((group) => {
        // Use DroppableCategory (with DnD support) only when grouping by type
        // and the group key matches a valid CardCategory
        const isCategoryKey = (key: string): key is CardCategory =>
          key !== "all" &&
          group.cards.length > 0 &&
          group.cards[0].category === key;

        if (isCategoryKey(group.key)) {
          return (
            <DroppableCategory
              key={group.key}
              category={group.key}
              cards={group.cards}
              onRemoveCard={onRemoveCard}
              onMoveToMaybeboard={onMoveToMaybeboard}
              onMoveToSideboard={onMoveToSideboard}
              onChangeCategory={onChangeCategory}
              violationCardIds={violationCardIds}
              admissions={admissions}
            />
          );
        }
        return (
          <GenericGroup
            key={group.key}
            label={group.label}
            cards={group.cards}
            onRemoveCard={onRemoveCard}
            onMoveToMaybeboard={onMoveToMaybeboard}
            onMoveToSideboard={onMoveToSideboard}
            onChangeCategory={onChangeCategory}
            violationCardIds={violationCardIds}
            admissions={admissions}
          />
        );
      })}
    </>
  );
}
