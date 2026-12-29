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
import { flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { LocalizedDeckTextProvider } from "@/components/card/LocalizedDeckTextContext";
import { ColorIdentityBanner } from "@/components/deck/ColorIdentityBanner";
import { useSelectAllCommand } from "@/hooks/useSelectAllCommand";
import { useCardInView } from "@/components/deck/card-in-view";
import { selectAllOnShortcut } from "@/components/deck/card-picking";
import { CardPanelSlot } from "@/components/deck/CardPanelSlot";
import { CardPanelToggle } from "@/components/deck/CardPanelToggle";
import { CompanionZone } from "@/components/deck/CompanionZone";
import { DeckCardCount } from "@/components/deck/DeckCardCount";
import { DeckDisplayChoice } from "@/components/deck/DeckDisplaySheetSlot";
import { DeckLayoutControls } from "@/components/deck/DeckLayoutControls";
import { DeckSignsSlot } from "@/components/deck/DeckSignsSlot";
import { MainZoneContent } from "@/components/deck/MainZoneContent";
import { MainZoneToolbar } from "@/components/deck/MainZoneToolbar";
import { SecondaryZoneContentSlot } from "@/components/deck/SecondaryZoneContentSlot";
import { DeckZoneTabs } from "@/components/deck/DeckZoneTabs";
import type { DisplaySheetState } from "@/components/deck/ZoneControls";
import { useCardFocusKeeper } from "@/components/deck/use-card-focus-keeper";
import { cn } from "@/components/ui/utils";
import {
  useDeckFilterState,
  type DeckFilterState,
} from "@/hooks/useDeckFilterState";
import { useDeckViewFilter } from "@/hooks/useDeckViewFilter";
import { useMainDeckSelection } from "@/hooks/useMainDeckSelection";
import { useShownDeckView } from "@/hooks/useShownDeckView";
import { useMissingCopies } from "@/lib/collection/owned-quantity";
import { getColorIdentityViolations } from "@/lib/deck/color-identity";
import { deckSizeRuleInFormat } from "@/lib/deck/deck-size";
import { filterCardGroups } from "@/lib/deck/deck-view-filter";
import { ACTIVE_SURFACE_ID } from "@/lib/deck/drop-targets";
import { getFormatConfig } from "@/lib/deck/formats";
import { cardsFromZoneSource } from "@/lib/deck/zone-source";
import { supportsPartner, partnerSlotLabel } from "@/lib/deck/pairing";
import { sortByMissingCopies, sortCards, groupCards } from "@/lib/deck/sort";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck, DeckCard, DeckZone } from "@/lib/deck/types";
import { tallyZones } from "@/lib/deck/zone-tally";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";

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
  /**
   * The phone's sheet of the main zone's controls (I-117), which the page's
   * toolbar opens; closed for good when the page has no such toolbar.
   */
  readonly display?: DisplaySheetState;
}

/** The sheet of a page without a button to open it. */
const NO_DISPLAY_SHEET: DisplaySheetState = {
  isOpen: false,
  onClose: () => undefined,
  buttonRef: { current: null },
};

/**
 * The open deck: its command zone, its three zones, the filter over them, and
 * the sort and group of the main one.
 */
export function DeckEditor(props: DeckEditorProps) {
  const { deck } = props;
  // Deduplicate cards by id (guard against import bugs creating duplicate rows)
  const uniqueCards = useMemo(() => cardsFromZoneSource(deck), [deck]);
  // Every card this editor names, the command zone's too — one batch for the whole deck
  const { commander, partner, companion } = deck;
  const cardNames = useMemo(
    () =>
      [commander, partner, companion, ...uniqueCards].flatMap((card) =>
        card ? [card.name] : []
      ),
    [commander, partner, companion, uniqueCards]
  );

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
  display = NO_DISPLAY_SHEET,
}: DeckEditorPanelProps) {
  const t = useTranslations("builder");
  const viewMode = useShownDeckView();
  // Only the main deck has stacks, a table and text: beside them, the other zones are lists.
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
  const tabsRef = useRef<HTMLDivElement>(null);
  // The button that opens the zone leaves the page: its tab takes the focus.
  const openZoneOfMatches = (zone: DeckZone) => {
    flushSync(() => setActiveZone(zone));
    tabsRef.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.focus();
  };

  const focusKeeper = useCardFocusKeeper();
  const cardInView = useCardInView();

  // Cards split by zone
  const mainCards = uniqueCards.filter((c) => c.zone === "main");
  const openZoneCards = uniqueCards.filter((c) => c.zone === activeZone);

  // The text view and an empty zone show no mark to explain.
  const showsSigns =
    openZoneCards.length > 0 && (activeZone !== "main" || viewMode !== "text");

  // Sort then group main-zone cards, for every view
  const missingCopiesOf = useMissingCopies(sortField === "ownership");
  const sortedMainCards = missingCopiesOf
    ? sortByMissingCopies(mainCards, missingCopiesOf, sortDirection)
    : sortCards(mainCards, sortField, sortDirection);
  const allGroups = groupCards(sortedMainCards, groupBy);
  const ownFilterState = useDeckFilterState();
  const filterState = filterStateProp ?? ownFilterState;
  const { filter, isOn, matches, hiddenAdditions, setFilter } =
    useDeckViewFilter(
      deck,
      { cards: uniqueCards, zone: activeZone },
      filterState
    );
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
  const selectAll = hasCardsToTick ? selection.selectAll : null;
  useSelectAllCommand(selectAll);
  // An ungrouped deck without cards still has one group, with nothing to fold,
  // and the filter holds every group open.
  const foldableKeys =
    mainCards.length > 0 && !isOn ? cardGroups.map((group) => group.key) : [];

  const violationCardIds = useMemo(() => {
    const ids = new Set<string>();
    for (const v of getColorIdentityViolations(deck)) ids.add(v.cardId);
    return ids;
  }, [deck]);

  // The command zone stays on screen above the list, and counts with the main
  // deck: when it matches the filter too, as in the curve's bars.
  const commandZone = [deck.commander, deck.partner].filter(
    (card) => card !== null
  );
  const tally = tallyZones(uniqueCards, commandZone, matches);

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
      // Not a control: it reads the keys of the controls inside it, and which
      // card the pointer or the focus reaches. A `div` means nothing to a
      // screen reader, with `none` or without a role.
      role="none"
      {...cardInView}
      onKeyDown={selectAll ? selectAllOnShortcut(selectAll) : undefined}
    >
      {/* Commander zone */}
      {(deck.commander || formatHasCommander) && (
        <div className="border-b border-[var(--line)]">
          {deck.commander ? (
            // Two commanders share the line from `xl` up; narrower, one name would cut the other.
            <div className="flex flex-col divide-y divide-[var(--line)] xl:flex-row xl:divide-x xl:divide-y-0">
              <ColorIdentityBanner
                cardId={deck.commander.id}
                name={deck.commander.name}
                colorIdentity={deck.commander.colorIdentity}
                artUri={deck.commander.artCropUri}
                onRemove={clearCommander}
                label="CMD"
              />
              {hasPartner && deck.partner && (
                <ColorIdentityBanner
                  cardId={deck.partner.id}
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
                  <div className="flex min-h-11 flex-none items-center px-4 xl:flex-1">
                    <span className="text-[0.8125rem] text-[var(--text-secondary)]">
                      {t("searchPartner", {
                        partnerLabel: partnerSlotLabel(deck.pairingType),
                      })}
                    </span>
                  </div>
                )}
            </div>
          ) : (
            <div className="flex min-h-11 items-center px-4">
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
          There the tabs have a scroll of their own. The tabs' margin keeps the rest at the end of
          its line, the view buttons too when they wrap. */}
      <div className="relative flex min-h-12 flex-wrap items-center gap-2 overflow-x-auto border-b border-[var(--line)] px-3 py-2 max-sm:min-h-0 max-sm:gap-0 max-sm:px-1 max-sm:py-0 md:px-4">
        <DeckZoneTabs
          ref={tabsRef}
          tally={tally}
          isFiltered={isOn}
          activeZone={activeZone}
          onSelect={setActiveZone}
        />

        <CardPanelToggle />

        {/* View mode toggle — only relevant for main zone. A named toolbar: the
            search panel has its own "List view" button, so without the name a
            screen reader hears the same button twice (TT-11). */}
        {activeZone === "main" && (
          <div
            role="toolbar"
            aria-label={t("viewMode.toolbar")}
            className="flex items-center gap-0.5 max-sm:hidden"
          >
            <DeckCardCount
              cardCount={tally.main.total}
              rule={deckSizeRuleInFormat(deck)}
              separator="/"
              className="text-xs font-medium mr-1"
            />
            <DeckLayoutControls />
          </div>
        )}
        {activeZone === "main" && <DeckDisplayChoice />}
      </div>

      {/* Sort and group for the main zone, and the filter for every one */}
      <MainZoneToolbar
        deckId={deck.id}
        display={display}
        groupKeys={foldableKeys}
        zone={activeZone}
        cards={uniqueCards}
        format={deck.format}
        filter={filter}
        onFilterChange={setFilter}
        takeFocusRequest={filterState.takeFocusRequest}
        hasCards={openZoneCards.length > 0}
        shownCards={shownCards}
        tally={tally}
        hiddenAdditions={hiddenAdditions}
        onOpenZone={openZoneOfMatches}
        selection={selection}
      />

      {/* Zone content — uses parent DndContext from BuilderPage (main zone only).
          The scroll padding keeps a row focused with Tab clear of the group
          heading stuck above it (WCAG 2.2 SC 2.4.11,
          https://www.w3.org/TR/WCAG22/#focus-not-obscured-minimum, read 2026-12-22).
          A press between the controls focuses the list, so that Ctrl+A reaches
          the deck; Tab does not stop here, hence no outline. */}
      <div className="flex min-h-0 flex-1">
        <div
          ref={setDeckPanelRef}
          tabIndex={-1}
          {...focusKeeper}
          className="min-w-0 flex-1 outline-none scroll-pt-10 overflow-y-auto p-3 md:p-4 [@media(pointer:coarse)]:scroll-pt-14"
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
              onChangeCategory={(id, category) =>
                void updateCardCategory(id, category)
              }
              picking={selection}
            />
          )}
          <SecondaryZoneContentSlot
            zone={activeZone}
            format={deck.format}
            cards={openZoneCards}
            matches={isOn ? matches : undefined}
            viewMode={sideViewMode}
            gridCols={gridCols}
            onRemoveCard={onRemoveCard}
            onCardClick={onCardClick}
            moveCardToZone={moveCardToZone}
          />
          {showsSigns && <DeckSignsSlot format={deck.format} />}
        </div>
        <CardPanelSlot deck={deck} />
      </div>
    </div>
  );
}
