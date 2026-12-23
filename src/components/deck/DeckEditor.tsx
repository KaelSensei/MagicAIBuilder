"use client";
// Main deck editor with drag & drop zones, category drag, and grid/list toggle
import { useDroppable } from "@dnd-kit/core";
import React, {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { LocalizedDeckTextProvider } from "@/components/card/LocalizedDeckTextContext";
import { ColorIdentityBanner } from "@/components/deck/ColorIdentityBanner";
import { selectAllOnShortcut } from "@/components/deck/card-picking";
import { CompanionZone } from "@/components/deck/CompanionZone";
import { DeckCardCount } from "@/components/deck/DeckCardCount";
import { DeckDisplayButton } from "@/components/deck/DeckDisplaySheetSlot";
import { DeckLayoutControls } from "@/components/deck/DeckLayoutControls";
import { MainZoneContent } from "@/components/deck/MainZoneContent";
import { MainZoneToolbar } from "@/components/deck/MainZoneToolbar";
import { SecondaryZoneContentSlot } from "@/components/deck/SecondaryZoneContentSlot";
import { DeckZoneTab } from "@/components/deck/DeckZoneTab";
import { useCardFocusKeeper } from "@/components/deck/use-card-focus-keeper";
import { cn } from "@/components/ui/utils";
import {
  useDeckFilterState,
  type DeckFilterState,
} from "@/hooks/useDeckFilterState";
import { useDeckViewFilter } from "@/hooks/useDeckViewFilter";
import { useMainDeckSelection } from "@/hooks/useMainDeckSelection";
import { useShownDeckView } from "@/hooks/useShownDeckView";
import { getColorIdentityViolations } from "@/lib/deck/color-identity";
import { deckSizeRuleInFormat } from "@/lib/deck/deck-size";
import { filterCardGroups } from "@/lib/deck/deck-view-filter";
import { ACTIVE_SURFACE_ID } from "@/lib/deck/drop-targets";
import { getFormatConfig } from "@/lib/deck/formats";
import { cardsFromZoneSource } from "@/lib/deck/zone-source";
import { supportsPartner, partnerSlotLabel } from "@/lib/deck/pairing";
import { sortCards, groupCards } from "@/lib/deck/sort";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";

type DeckZone = "main" | "sideboard" | "maybeboard";


interface DeckEditorProps {
  readonly deck: Deck;
  readonly onRemoveCard: (id: string) => void;
  readonly onCardClick?: (card: DeckCard) => void;
  readonly className?: string;
  readonly activeZone?: "main" | "sideboard" | "maybeboard";
  readonly onActiveZoneChange?: (
    zone: "main" | "sideboard" | "maybeboard"
  ) => void;
  /**
   * Shown in the main zone in place of its card list. The page passes it only
   * while the deck holds no card, so it never hides one.
   */
  readonly startPanel?: ReactNode;
  /**
   * Where the in-deck filter is kept, when the page holds it so that the
   * statistics can set it; the editor's own otherwise.
   */
  readonly filterState?: DeckFilterState;
}

/**
 * The open deck: its command zone, its three zones, and the sort, group and
 * filter of the main one.
 */
export function DeckEditor(props: DeckEditorProps) {
  const { deck } = props;
  // Deduplicate cards by id (guard against import bugs creating duplicate rows)
  const uniqueCards = useMemo(() => cardsFromZoneSource(deck), [deck]);
  // Every row this editor renders, across zones — one batch for the whole deck
  const cardNames = useMemo(() => uniqueCards.map((c) => c.name), [uniqueCards]);

  return (
    <LocalizedDeckTextProvider names={cardNames}>
      <DeckEditorPanel {...props} uniqueCards={uniqueCards} />
    </LocalizedDeckTextProvider>
  );
}

interface DeckEditorPanelProps extends DeckEditorProps {
  /** The deck's rows, each once and in its stored zone. */
  readonly uniqueCards: readonly DeckCard[];
}

/** The editor itself, under the provider of the names its rows show. */
function DeckEditorPanel({
  deck,
  uniqueCards,
  onRemoveCard,
  onCardClick,
  className,
  activeZone: activeZoneProp,
  onActiveZoneChange,
  startPanel,
  filterState: filterStateProp,
}: DeckEditorPanelProps) {
  const t = useTranslations("builder");
  const viewMode = useShownDeckView();
  // Only the main deck has stacks and text: beside them, the other zones are lists.
  const sideViewMode = viewMode === "grid" ? "grid" : "list";
  const gridCols = useDeckViewPreferencesStore((s) => s.gridCols);
  const clearCommander = useDeckStore((s) => s.clearCommander);
  const setPartner = useDeckStore((s) => s.setPartner);
  const setCompanion = useDeckStore((s) => s.setCompanion);
  const clearCompanion = useCallback(() => {
    void setCompanion(null);
  }, [setCompanion]);
  const moveCardToZone = useDeckStore((s) => s.moveCardToZone);
  const moveToMaybeboard = useDeckStore((s) => s.moveToMaybeboard);
  const updateCardCategory = useDeckStore((s) => s.updateCardCategory);
  const sortField = useDeckStore((s) => s.sortField);
  const sortDirection = useDeckStore((s) => s.sortDirection);
  const groupBy = useDeckStore((s) => s.groupBy);

  // Active zone tab — controlled from parent when props provided, otherwise local state
  const [activeZoneLocal, setActiveZoneLocal] = useState<DeckZone>("main");
  const activeZone = activeZoneProp ?? activeZoneLocal;
  const setActiveZone = (zone: DeckZone) => {
    setActiveZoneLocal(zone);
    onActiveZoneChange?.(zone);
  };

  // The phone's sheet of the main zone's controls (I-117)
  const [isDisplayOpen, setIsDisplayOpen] = useState(false);
  const displayButtonRef = useRef<HTMLButtonElement>(null);

  const focusKeeper = useCardFocusKeeper();

  // Cards split by zone
  const mainCards = uniqueCards.filter((c) => c.zone === "main");
  const sideboardCards = uniqueCards.filter((c) => c.zone === "sideboard");
  const maybeboardCards = uniqueCards.filter((c) => c.zone === "maybeboard");

  // Sort then group main-zone cards, for both views
  const sortedMainCards = sortCards(mainCards, sortField, sortDirection);
  const allGroups = groupCards(sortedMainCards, groupBy);
  const ownFilterState = useDeckFilterState();
  const filterState = filterStateProp ?? ownFilterState;
  const { filter, isOn, matches, hiddenAdditions, setFilter } =
    useDeckViewFilter(deck.id, mainCards, filterState);
  const cardGroups = isOn ? filterCardGroups(allGroups, matches) : allGroups;
  const shownCards = cardGroups.flatMap((group) => group.cards);
  const selection = useMainDeckSelection(
    deck.id,
    cardGroups,
    viewMode !== "text"
  );
  // Without a card on screen to tick, Ctrl+A keeps the browser's meaning.
  const hasCardsToTick =
    activeZone === "main" && selection.isOffered && shownCards.length > 0;
  // An ungrouped deck without cards still has one group, with nothing to fold,
  // and the filter holds every group open.
  const foldableKeys =
    mainCards.length > 0 && !isOn ? cardGroups.map((group) => group.key) : [];

  const violationCardIds = useMemo(() => {
    const ids = new Set<string>();
    for (const v of getColorIdentityViolations(deck)) ids.add(v.cardId);
    return ids;
  }, [deck]);

  // Total only counts main deck + commander/partner (sideboard/maybeboard excluded)
  const totalCards =
    mainCards.reduce((sum, c) => sum + c.quantity, 0) +
    (deck.commander ? 1 : 0) +
    (deck.partner ? 1 : 0);

  // The filter's own count, over the same cards. The command zone stays on
  // screen above the list and counts when it matches, as in the curve's bars.
  const commandZoneRows = [deck.commander, deck.partner].filter(
    (card) => card !== null
  );
  const shownCopies =
    commandZoneRows.filter(matches).length +
    mainCards.filter(matches).reduce((sum, c) => sum + c.quantity, 0);

  // CR 903.3: only the Commander variants have a commander. A deck switched to
  // another format keeps the one it had, with its banner and its remove button,
  // but nothing here asks that deck for a commander or a partner.
  const formatHasCommander = getFormatConfig(deck.format).hasCommander;
  // Whether we have a partner to show alongside the commander
  const hasPartner =
    supportsPartner(deck.pairingType) &&
    deck.partner &&
    deck.partner.name !== deck.commander?.name;

  // Top-level droppable — catches any search card dropped anywhere on the deck panel
  const { setNodeRef: setDeckPanelRef } = useDroppable({
    id: ACTIVE_SURFACE_ID,
    data: { zone: activeZone },
  });

  return (
    <div
      className={cn("flex flex-col h-full", className)}
      onKeyDown={
        hasCardsToTick ? selectAllOnShortcut(selection.selectAll) : undefined
      }
    >
      {/* Commander zone */}
      {(deck.commander || formatHasCommander) && (
        <div className="border-b border-[var(--line)]">
          {deck.commander ? (
            <div className="flex divide-x divide-[var(--line)] max-sm:flex-col max-sm:divide-x-0 max-sm:divide-y">
              <ColorIdentityBanner
                name={deck.commander.name}
                colorIdentity={deck.commander.colorIdentity}
                artUri={deck.commander.artCropUri}
                onRemove={clearCommander}
                label="CMD"
              />
              {/* Partner banner (side by side, 50/50) */}
              {hasPartner && deck.partner && (
                <ColorIdentityBanner
                  name={deck.partner.name}
                  colorIdentity={deck.partner.colorIdentity}
                  artUri={deck.partner.artCropUri}
                  onRemove={() => setPartner(null)}
                  label={partnerSlotLabel(deck.pairingType)}
                />
              )}
              {/* Partner placeholder when slot is open but not filled */}
              {formatHasCommander &&
                !hasPartner &&
                supportsPartner(deck.pairingType) && (
                  <div className="flex h-[82px] flex-1 items-center px-4 max-sm:h-11 max-sm:flex-none">
                    <span className="text-[0.8125rem] text-[var(--text-secondary)]">
                      {t("searchPartner", {
                        partnerLabel: partnerSlotLabel(deck.pairingType),
                      })}
                    </span>
                  </div>
                )}
            </div>
          ) : (
            <div className="flex h-[82px] items-center px-4 max-sm:h-11">
              <p className="text-[0.9375rem] text-[var(--text-secondary)]">
                {t("searchCommander")}
              </p>
            </div>
          )}
        </div>
      )}

      <CompanionZone deck={deck} deckViewMode={sideViewMode} />

      {/* Zone tabs: Main / Sideboard / Considering. `relative` keeps the layout
          buttons' `sr-only` labels, which are absolute, inside this bar's own
          scroll: outside it, they made the whole panel scroll sideways on a phone.
          There the tabs have a scroll of their own, so that the button at the end
          of the line stays in view. */}
      <div className="relative flex min-h-12 items-center justify-between gap-2 overflow-x-auto border-b border-[var(--line)] px-3 py-2 max-sm:min-h-0 max-sm:flex-wrap max-sm:gap-0 max-sm:px-1 max-sm:py-0 md:px-4">
        <div className="flex items-center gap-0 max-sm:min-w-0 max-sm:flex-1 max-sm:overflow-x-auto">
          {(
            [
              {
                zone: "main" as DeckZone,
                label: t("zones.main"),
                count:
                  mainCards.reduce((s, c) => s + c.quantity, 0) +
                  (deck.commander ? 1 : 0) +
                  (deck.partner ? 1 : 0),
              },
              {
                zone: "sideboard" as DeckZone,
                label: t("zones.sideboard"),
                count: sideboardCards.reduce((s, c) => s + c.quantity, 0),
              },
              {
                zone: "maybeboard" as DeckZone,
                label: t("zones.considering"),
                count: maybeboardCards.reduce((s, c) => s + c.quantity, 0),
              },
            ] as const
          ).map(({ zone, label, count }) => (
            <DeckZoneTab
              key={zone}
              zone={zone}
              label={label}
              count={count}
              isActive={activeZone === zone}
              onSelect={setActiveZone}
            />
          ))}
        </div>

        {/* View mode toggle — only relevant for main zone. A named toolbar: the
            search panel has its own "List view" button, so without the name a
            screen reader hears the same button twice (TT-11). */}
        {activeZone === "main" && (
          <div
            role="toolbar"
            aria-label={t("viewMode.toolbar")}
            className="flex items-center gap-0.5 ml-auto max-sm:hidden"
          >
            <DeckCardCount
              cardCount={totalCards}
              rule={deckSizeRuleInFormat(deck)}
              separator="/"
              className="text-xs font-medium mr-1"
            />
            <DeckLayoutControls />
          </div>
        )}
        {activeZone === "main" && (
          <DeckDisplayButton
            ref={displayButtonRef}
            onClick={() => setIsDisplayOpen(true)}
          />
        )}
      </div>

      {/* Sort & group toolbar — only for main zone */}
      {activeZone === "main" && (
        <MainZoneToolbar
          deckId={deck.id}
          display={{
            isOpen: isDisplayOpen,
            onClose: () => setIsDisplayOpen(false),
            buttonRef: displayButtonRef,
          }}
          groupKeys={foldableKeys}
          cards={mainCards}
          filter={filter}
          onFilterChange={setFilter}
          takeFocusRequest={filterState.takeFocusRequest}
          shownCards={shownCards}
          shownCopies={shownCopies}
          totalCopies={totalCards}
          hiddenAdditions={hiddenAdditions}
          selection={selection}
        />
      )}

      {/* Zone content — uses parent DndContext from BuilderPage (main zone only).
          The scroll padding keeps a row focused with Tab clear of the group
          heading stuck above it (WCAG 2.2 SC 2.4.11,
          https://www.w3.org/TR/WCAG22/#focus-not-obscured-minimum, read 2026-12-22).
          A press between the controls focuses the list, so that Ctrl+A reaches
          the deck; Tab does not stop here, hence no outline. */}
      <div
        ref={setDeckPanelRef}
        tabIndex={-1}
        {...focusKeeper}
        className="flex-1 outline-none scroll-pt-10 overflow-y-auto p-3 md:p-4 [@media(pointer:coarse)]:scroll-pt-14"
      >
        {activeZone === "main" && startPanel}
        {activeZone === "main" && !startPanel && (
          <MainZoneContent
            deck={deck}
            mainCards={sortedMainCards}
            viewMode={viewMode}
            gridCols={gridCols}
            cardGroups={cardGroups}
            matches={isOn ? matches : undefined}
            violationCardIds={violationCardIds}
            onRemoveCard={onRemoveCard}
            onCardClick={onCardClick}
            clearCommander={clearCommander}
            setPartner={setPartner}
            clearCompanion={clearCompanion}
            onMoveToMaybeboard={moveToMaybeboard}
            onMoveToSideboard={(id) => void moveCardToZone(id, "sideboard")}
            onChangeCategory={(id, category) => void updateCardCategory(id, category)}
            picking={selection}
          />
        )}
        {activeZone === "main" && !startPanel && isOn && cardGroups.length === 0 && (
          <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
            {t("deckFilter.noMatch")}
          </p>
        )}
        <SecondaryZoneContentSlot
          zone={activeZone}
          format={deck.format}
          cards={activeZone === "sideboard" ? sideboardCards : maybeboardCards}
          viewMode={sideViewMode}
          gridCols={gridCols}
          onRemoveCard={onRemoveCard}
          onCardClick={onCardClick}
          moveCardToZone={moveCardToZone}
        />
      </div>
    </div>
  );
}
