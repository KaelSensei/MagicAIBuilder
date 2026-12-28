"use client";
/**
 * The main deck zone: the 99 as a sortable list, as a grid under the command
 * zone's tiles, or as stacks, a table or text (`StacksView`, `DeckTableView`,
 * `TextView`, loaded on demand), grouped by category or by whatever the toolbar selected.
 * Each group's heading, fold and drop target are `DeckCardGroup`'s.
 *
 * @module deck/MainZoneContent
 */

import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Layers } from "lucide-react";
import React, { useMemo } from "react";
import { useTranslations } from "next-intl";
import { CardListItem } from "@/components/card/CardListItem";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import { ColorIdentityViolationLabel } from "@/components/deck/ColorIdentityViolationLabel";
import type { CardPicking } from "@/components/deck/card-picking";
import { CardCategorySelect } from "@/components/deck/CardCategorySelect";
import { CardPickButton } from "@/components/deck/CardSelectBox";
import {
  categoryOfGroup,
  DeckCardGroup,
} from "@/components/deck/DeckCardGroup";
import { GridCommandZone } from "@/components/deck/GridCommandZone";
import { GridZoneCard } from "@/components/deck/GridZoneCard";
import { RulebreakerAdmissionNote } from "@/components/deck/RulebreakerAdmissionNote";
import { gridColsClass } from "@/components/deck/grid-cols";
import { StacksViewSlot } from "@/components/deck/StacksViewSlot";
import { DeckTableViewSlot } from "@/components/deck/DeckTableViewSlot";
import { TextViewSlot } from "@/components/deck/TextViewSlot";
import {
  HOLDABLE_CARD_CLASS,
  useCardPickGestures,
} from "@/components/deck/use-card-pick-gestures";
import { PHONE_ROW_TARGETS_CLASS } from "@/components/card/row-icon-button";
import { HelpLink } from "@/components/help/HelpLink";
import { cn } from "@/components/ui/utils";
import { rulebreakerAdmissions } from "@/lib/deck/color-identity";
import type { DeckCardMatcher } from "@/lib/deck/deck-view-filter";
import type { CardGroup } from "@/lib/deck/sort";
import type { Deck, DeckCard, CardCategory } from "@/lib/deck/types";
import type { DeckViewMode } from "@/lib/ui/deck-view-preferences";
import type { RulebreakerAdmission } from "@/modules/format-rules";

// Draggable card list item (for intra-deck category drag)
function DraggableDeckCard({
  card,
  format,
  onRemove,
  onMoveToMaybeboard,
  onMoveToSideboard,
  onChangeCategory,
  isColorIdentityViolation = false,
  admission,
  picking,
}: {
  readonly card: DeckCard;
  readonly format: Deck["format"];
  readonly onRemove: (id: string) => void;
  readonly onMoveToMaybeboard?: (id: string) => void;
  readonly onMoveToSideboard?: (id: string) => void;
  readonly onChangeCategory?: (id: string, category: CardCategory) => void;
  readonly isColorIdentityViolation?: boolean;
  readonly admission?: RulebreakerAdmission;
  readonly picking: CardPicking;
}) {
  const t = useTranslations("builder");
  const name = useLocalizedDeckName(card.name);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `deck-card-${card.id}`,
    data: {
      cardId: card.id,
      sourceCategory: card.category,
      name,
      // A row takes a dropped card into its own category.
      place: t(`categories.${card.category}`),
    },
    attributes: { roleDescription: t("drag.role") },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };
  const gestures = useCardPickGestures(picking, card.id);
  const isPicked = picking.ids.has(card.id);

  return (
    <div
      ref={setNodeRef}
      data-deck-card={card.id}
      style={style}
      {...gestures}
      className={cn(
        "flex items-center group/drag stacked-row:flex-wrap",
        HOLDABLE_CARD_CLASS,
        PHONE_ROW_TARGETS_CLASS,
        picking.isOn && "select-none",
        isPicked && "rounded bg-[var(--accent)]/8"
      )}
    >
      {picking.isOn && (
        <CardPickButton
          cardName={name}
          isSelected={isPicked}
          onToggle={() => picking.toggle(card.id, false)}
          className="flex h-8 w-8 shrink-0 items-center justify-center"
          unpressedClassName="border-[var(--border)]"
        />
      )}
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="p-1 cursor-grab active:cursor-grabbing text-[var(--text-secondary)] opacity-0 group-hover/drag:opacity-50 hover:!opacity-100 focus-visible:opacity-100 transition-opacity shrink-0 stacked-row:[@media(hover:none)]:hidden"
        aria-label={t("actions.dragCardToReorder", { name })}
      >
        <GripVertical className="w-3 h-3" />
      </button>
      {onChangeCategory && (
        <details className="relative shrink-0">
          <summary
            aria-label={t("actions.changeCategoryFor", { name })}
            className="flex h-7 w-7 cursor-pointer list-none items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] [&::-webkit-details-marker]:hidden"
          >
            <Layers className="h-3.5 w-3.5" />
          </summary>
          <div className="absolute right-0 top-full z-30 mt-1 min-w-40 stacked-row:left-0 stacked-row:right-auto rounded-md border border-[var(--line)] bg-[var(--surface)] p-2 shadow-xl">
            <CardCategorySelect
              card={card}
              onChangeCategory={onChangeCategory}
              className="w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </div>
        </details>
      )}
      {/* On a phone the row's notes below wrap under it, instead of taking its width. */}
      <div
        className={cn(
          "flex-1 min-w-0",
          picking.isOn
            ? "stacked-row:basis-[calc(100%-6rem)]"
            : "stacked-row:basis-[calc(100%-4rem)]"
        )}
      >
        <CardListItem
          card={card}
          format={format}
          onRemove={onRemove}
          onMoveToMaybeboard={onMoveToMaybeboard}
          onMoveToSideboard={onMoveToSideboard}
          showNotes
          className={cn(
            isColorIdentityViolation &&
              "ring-1 ring-[var(--tone-danger)] bg-[var(--tone-danger-fill)] opacity-80 hover:opacity-100"
          )}
        />
      </div>
      <ColorIdentityViolationLabel
        isViolation={isColorIdentityViolation}
        className="block max-w-36 shrink-0 stacked-row:max-w-full"
      />
      <RulebreakerAdmissionNote admission={admission} cardName={name} />
    </div>
  );
}

// ─── Main zone sub-component ──────────────────────────────────────────────────

export interface MainZoneContentProps {
  readonly deck: Deck;
  readonly mainCards: Deck["cards"];
  readonly viewMode: DeckViewMode;
  readonly gridCols: number;
  readonly cardGroups: CardGroup[];
  /** The in-deck filter's test, while it is on: the text holds more than the main deck. */
  readonly matches?: DeckCardMatcher;
  readonly violationCardIds: ReadonlySet<string>;
  readonly onRemoveCard: (id: string) => void;
  readonly onCardClick?: (card: DeckCard) => void;
  readonly clearCommander: () => void;
  readonly setPartner: (p: null) => void;
  readonly clearCompanion: () => void;
  readonly onMoveToMaybeboard?: (id: string) => void;
  readonly onMoveToSideboard?: (id: string) => void;
  readonly onChangeCategory?: (id: string, category: CardCategory) => void;
  /** The cards the player ticked, and the way to tick more. */
  readonly picking: CardPicking;
}

export function MainZoneContent({
  deck,
  mainCards,
  viewMode,
  gridCols,
  cardGroups,
  matches,
  violationCardIds,
  onRemoveCard,
  onCardClick,
  clearCommander,
  setPartner,
  clearCompanion,
  onMoveToMaybeboard,
  onMoveToSideboard,
  onChangeCategory,
  picking,
}: MainZoneContentProps) {
  const t = useTranslations("builder");
  const admissions = useMemo(() => rulebreakerAdmissions(deck), [deck]);
  if (viewMode === "text") {
    return <TextViewSlot deck={deck} cardGroups={cardGroups} matches={matches} />;
  }
  if ((viewMode === "stacks" || viewMode === "table") && mainCards.length > 0) {
    const view = {
      deckId: deck.id,
      cardGroups,
      violationCardIds,
      admissions,
      onRemoveCard,
      onCardClick,
      onMoveToMaybeboard,
      onMoveToSideboard,
      onChangeCategory,
      picking,
    };
    return viewMode === "stacks" ? (
      <StacksViewSlot {...view} />
    ) : (
      <DeckTableViewSlot {...view} format={deck.format} />
    );
  }
  if (viewMode === "grid") {
    return (
      <>
        <GridCommandZone
          deck={deck}
          gridCols={gridCols}
          onCardClick={onCardClick}
          clearCommander={clearCommander}
          setPartner={setPartner}
          clearCompanion={clearCompanion}
        />
        {mainCards.length > 0 &&
          cardGroups.map((group) => (
            <DeckCardGroup key={group.key} deckId={deck.id} group={group}>
              <div className={gridColsClass(gridCols)}>
                {group.cards.map((card) => (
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
                    picking={picking}
                  />
                ))}
              </div>
            </DeckCardGroup>
          ))}
        {!deck.commander && mainCards.length === 0 && (
          <div className="flex h-32 flex-col items-center justify-center gap-1 text-sm text-[var(--text-secondary)]">
            {t("noCardsYet")}
            <HelpLink to="getting-started" />
          </div>
        )}
      </>
    );
  }

  return (
    <>
      {cardGroups.map((group) => {
        const rows = group.cards.map((card) => (
          <DraggableDeckCard
            key={card.id}
            card={card}
            format={deck.format}
            onRemove={onRemoveCard}
            onMoveToMaybeboard={onMoveToMaybeboard}
            onMoveToSideboard={onMoveToSideboard}
            onChangeCategory={onChangeCategory}
            isColorIdentityViolation={violationCardIds.has(card.id)}
            admission={admissions.get(card.id)}
            picking={picking}
          />
        ));
        return (
          <DeckCardGroup key={group.key} deckId={deck.id} group={group}>
            <div className="pl-1">
              {/* Rows make room for a dragged card only where a drop on them means something. */}
              {categoryOfGroup(group) ? (
                <SortableContext
                  items={group.cards.map((card) => `deck-card-${card.id}`)}
                  strategy={verticalListSortingStrategy}
                >
                  {rows}
                </SortableContext>
              ) : (
                rows
              )}
            </div>
          </DeckCardGroup>
        );
      })}
    </>
  );
}
