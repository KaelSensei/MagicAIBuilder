"use client";
// Main builder view — 3-panel layout: Search | DeckEditor | Stats
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import type { DragEndEvent } from "@dnd-kit/core";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Check, Copy, Dices, Download, Pencil } from "lucide-react";
import { DataAsOfLine } from "@/components/deck/DataAsOfLine";
import { currentDataAsOfFacts } from "@/lib/deck/data-as-of";
import { useDeckStore, type DeckStore } from "@/lib/deck/store";
import { failureToRetry } from "@/lib/deck/deck-open-error";
import { isDeckStub } from "@/lib/deck/store-factories";
import { computeDeckStats } from "@/lib/deck/stats";
import { comboDataOf } from "@/lib/deck/combo-data-of";
import { countDeckCards, deckSizeRuleInFormat } from "@/lib/deck/deck-size";
import { deckHoldsACard } from "@/lib/deck/empty-deck";
import { addNamedCardToZone } from "@/lib/deck/ai-add-card";
import { logger } from "@/lib/logger";
import { useUIStore } from "@/lib/ui/store";
import { useBracketScore } from "@/hooks/useBracketScore";
import { useCardSearchResults } from "@/hooks/useCardSearchResults";
import { useAddCardWithNotice } from "@/hooks/useAddCardWithNotice";
import { useDeckDuplication } from "@/hooks/useDeckDuplication";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useShownDeckName } from "@/hooks/useShownDeckName";
import { Header } from "@/components/layout/Header";
import { SearchBar } from "@/components/search/SearchBar";
import { SearchResults } from "@/components/search/SearchResults";
import { searchWaitingFor } from "@/components/builder/search-waiting-for";
import {
  QuickAddButton,
  QuickAddPaletteHost,
} from "@/components/search/QuickAddPaletteHost";
import { DeckCardCount } from "@/components/deck/DeckCardCount";
import { DeckEditor } from "@/components/deck/DeckEditor";
import { useOnboardingContext } from "@/components/onboarding/OnboardingProvider";
import { FirstBuildChecklistSlot } from "@/components/onboarding/FirstBuildChecklistSlot";
import { StartPanel } from "@/components/onboarding/StartPanel";
import { DeckStats } from "@/components/deck/DeckStats";
import { DrawOddsPanelSlot } from "@/components/deck/DrawOddsPanelSlot";
import { OpeningSimulationSlot } from "@/components/deck/OpeningSimulationSlot";
import { BracketIndicator } from "@/components/deck/BracketIndicator";
import { DeckDetailsPanel } from "@/components/deck/DeckDetailsPanel";
import { useDeckBracketAssessment } from "@/components/deck/use-deck-bracket-assessment";
import { DeckDragArea } from "@/components/builder/DeckDragArea";
import { DeckSummaryBar } from "@/components/builder/DeckSummaryBar";
import { BuilderToolbarOverflow } from "@/components/builder/BuilderToolbarOverflow";
import { searchPanelStyle } from "@/components/builder/search-panel-style";
import { SharePopover } from "@/components/deck/SharePopover";
import { GameChangersBadge } from "@/components/deck/GameChangersBadge";
import { DeckProblemsSlot } from "@/components/deck/DeckProblemsSlot";
import {
  buildSearchQuery,
  buildCommanderSearchQuery,
  buildSetSearchQuery,
  buildColorSearchQuery,
  buildPartnerSearchQuery,
  buildCompanionSearchQuery,
} from "@/lib/scryfall/search";
import {
  SetAutocompleteSlot,
  setAutocompleteCode,
} from "@/components/builder/SetAutocompleteSlot";
import { CardSearchHelpSlot } from "@/components/builder/CardSearchHelpSlot";
import {
  SearchFiltersSlot,
  searchFiltersCode,
} from "@/components/builder/SearchFiltersSlot";
import { useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import type { SearchFilters as Filters } from "@/lib/scryfall/search-types";
import { NO_SEARCH_FILTERS } from "@/lib/scryfall/search-filters";
import { emptySearchNextStep } from "@/components/builder/empty-search-next-step";
import { focusSearchField } from "@/components/builder/focus-search-field";
import { useShowSearchField } from "@/components/builder/useShowSearchField";
import {
  pickIsSeated,
  togglePick,
  type SearchPick,
} from "@/components/builder/search-pick";
import type { DeckCard, CardCategory, DeckZone } from "@/lib/deck/types";
import { getFormatConfig, type DeckFormat } from "@/lib/deck/formats";
import type { PairingCard } from "@/lib/deck/partner-abilities";
import type { ScryfallCard } from "@/lib/scryfall/types";

import { KeyboardShortcutsModalSlot } from "@/components/layout/KeyboardShortcutsModalSlot";
import { KeyboardShortcutsTrigger } from "@/components/layout/KeyboardShortcutsTrigger";
import { motion, MotionFeatures } from "@/components/ui/motion";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { CombosPanel } from "@/modules/combos/ui/CombosPanel";
import { useCombos } from "@/modules/combos/client";
import { ExportModalSlot } from "@/components/deck/ExportModalSlot";
import { ImportDialogSlot } from "@/components/deck/ImportDialogSlot";
import { BulkEditButton } from "@/components/deck/BulkEditButton";
import { PrintingSelectorModalSlot } from "@/components/card/PrintingSelectorModalSlot";
import { useAISuggestions } from "@/hooks/useAISuggestions";
import { AISuggestionsPanelSlot } from "@/components/deck/AISuggestionsPanelSlot";
import type { DeckBrief } from "@/lib/ai/deck-brief";
import type { DeckQuestion } from "@/lib/ai/deck-question";
import { useResizePanel } from "@/hooks/useResizePanel";
import { PlaytestModalSlot } from "@/components/playtest/PlaytestModalSlot";
import { MetaPanel } from "@/modules/meta-insights/ui/MetaPanel";
import { MetaTrendsView } from "@/modules/meta-insights/ui/MetaTrendsView";
import { CollectionStatsPanel } from "@/components/deck/CollectionStatsPanel";
import { DeckVisibilityToggle } from "@/components/deck/DeckVisibilityToggle";
import { DeckSaveIndicator } from "@/components/deck/DeckSaveIndicator";
import { DeckUnavailableState } from "@/components/deck/DeckUnavailableState";
import { DeleteDeckButton } from "@/components/builder/DeleteDeckButton";
import { SavingPauseSlot } from "@/components/builder/SavingPauseSlot";
import { BuildScreenSlot } from "@/components/builder/builds/BuildScreenSlot";
import { BuildSwitcher } from "@/components/builder/builds/BuildSwitcher";
import { useShownBuild } from "@/components/builder/builds/use-shown-build";
import { DeckDepartureGate } from "@/components/builder/DeckDepartureGate";
import { useBuilderPanels } from "@/components/builder/useBuilderPanels";
import { useDeckDeparture } from "@/components/builder/useDeckDeparture";
import { useSession } from "next-auth/react";
import { SnapshotsPanel } from "@/components/deck/SnapshotsPanel";
import { CardPackagesPanel } from "@/components/deck/CardPackagesPanel";
import { useGameChangersSet } from "@/hooks/useGameChangers";
import { commandZoneSearch } from "@/lib/deck/format-standing";
import { useBanlistSet, useNotAsCommanderNames } from "@/hooks/useBanlist";
import { BuilderNameSearchModeBar } from "@/components/builder/BuilderNameSearchModeBar";
import { BuilderDescribedSearch } from "@/components/builder/BuilderDescribedSearch";
import { buildNaturalLanguageSearchContext } from "@/lib/search/natural-language-context";
import { toSearchLocale } from "@/lib/search/natural-language-description";
import { withDeckIdentityScope } from "@/lib/search/deck-identity-scope";
import { useCommanderIdentityScope } from "@/hooks/useCommanderIdentityScope";
import { CommanderIdentityChip } from "@/components/search/CommanderIdentityChip";
import {
  FLAT_PANELS_CLASS,
  MOBILE_PANEL_CLASS,
  SEARCH_PANEL_SCROLL_CLASS,
  SEARCH_RESULTS_SCROLL_CLASS,
  TITLE_ACTION_CLASS,
} from "@/components/builder/builder-classes";
import { BuilderColorSearchPicker } from "@/components/builder/BuilderColorSearchPicker";
import { CompanionPickHint } from "@/components/builder/CompanionPickHint";
import { BuilderPhoneControls } from "@/components/builder/BuilderPhoneControls";
import { BuilderPanelPairBar } from "@/components/builder/BuilderPanelPairBar";
import {
  panelsLayoutClass,
  panelVisibilityClass,
  STATS_BESIDE_CARD_PANEL_CLASS,
} from "@/components/builder/panel-layout";
import { keepPanelScroll } from "@/components/builder/keep-panel-scroll";
import { BuilderFrame } from "@/components/builder/BuilderFrame";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { explicitDropZone, searchDropZone } from "@/lib/deck/drop-targets";
import { ExternalCardDropTarget } from "@/components/builder/ExternalCardDropTarget";

type SearchMode = "name" | "set" | "color";

/** The deck list's rows slide to their new place, which the app's own features leave out. */
const loadLayoutMotionFeatures = () =>
  import("@/components/ui/layout-motion-features").then(({ domMax }) => domMax);

/** The search tabs, in display order. */
const SEARCH_MODES: readonly SearchMode[] = ["name", "set", "color"];

/** Message key for a search mode tab, resolved by the caller's `t`. */
function searchModeKey(mode: SearchMode): string {
  return `searchModes.${mode}`;
}

interface BuildSearchQueryFromModeParams {
  readonly mode: SearchMode;
  readonly searchText: string;
  readonly filters: Filters;
  readonly selectedSet: string;
  readonly colorFilter: string[];
  readonly commanderMode: boolean;
  readonly partnerMode: boolean;
  readonly companionMode: boolean;
  /** The deck's commander, whose partner abilities decide the partner search. */
  readonly deckCommander: PairingCard | null;
  readonly format?: DeckFormat;
  /** The commander's identity clause the name search adds; "" when widened or unset. */
  readonly identityScope: string;
}

function pinnedQueryLabel(pinned: string | null): string | undefined {
  if (pinned === null) return undefined;
  return pinned;
}

/** Name search can describe a card only when it is not choosing a command slot. */
function nameSearchAllowsDescription(input: {
  readonly mode: SearchMode;
  readonly commanderMode: boolean;
  readonly partnerMode: boolean;
  readonly companionMode: boolean;
}): boolean {
  return (
    input.mode === "name" &&
    !input.commanderMode &&
    !input.partnerMode &&
    !input.companionMode
  );
}

/** The confirmed description search, or the syntax query when none is pinned. */
function searchQueryOrPinned(pinned: string | null, syntax: string): string {
  if (pinned === null) return syntax;
  return pinned;
}

/** The confirmed description search is active only while description search is allowed. */
function descriptionSearchIsActive(
  describing: boolean,
  allowed: boolean
): boolean {
  return describing && allowed;
}

/** Build Scryfall search query based on current mode and filters */
function buildSearchQueryFromMode(p: BuildSearchQueryFromModeParams): string {
  const format = p.format ?? "commander";
  const legality = getFormatConfig(format).scryfallLegality;
  if (p.commanderMode) {
    return commandZoneSearch(
      format,
      buildCommanderSearchQuery(p.searchText, p.filters)
    );
  }
  if (p.partnerMode) {
    return commandZoneSearch(
      format,
      buildPartnerSearchQuery(
        p.deckCommander,
        p.searchText,
        p.filters,
        legality
      )
    );
  }
  if (p.companionMode) {
    return buildCompanionSearchQuery(p.searchText, p.filters, legality);
  }
  switch (p.mode) {
    case "set":
      return p.selectedSet
        ? buildSetSearchQuery(p.selectedSet, p.colorFilter, legality)
        : "";
    case "color":
      return p.colorFilter.length > 0 || p.searchText
        ? buildColorSearchQuery(p.colorFilter, p.searchText, false, legality)
        : "";
    default:
      return withDeckIdentityScope(
        buildSearchQuery(p.searchText, p.filters, legality),
        p.identityScope
      );
  }
}

interface PickedCard {
  readonly pick: SearchPick;
  readonly card: ScryfallCard;
  /** What the deck's commander pairs with: a Background joins it as the second commander. */
  readonly pairingType?: string;
}

/** Puts the search result pressed during a pick in the command zone, and settles once saved. */
function seatPickedCard(
  { pick, card, pairingType }: PickedCard,
  actions: Pick<DeckStore, "setCommander" | "setPartner" | "setCompanion">
): Promise<void> {
  if (pick === "companion") return actions.setCompanion(card);
  const isBackground = (card.type_line ?? "")
    .toLowerCase()
    .includes("background");
  return pick === "partner" || (pairingType === "background" && isBackground)
    ? actions.setPartner(card)
    : actions.setCommander(card);
}

/** Get category name from drop target ID if it's a category drop */
function getCategoryFromDropId(overId: string): string | null {
  if (overId.startsWith("deck-category-")) {
    return overId.replace("deck-category-", "");
  }
  return null;
}

interface UnavailableBuilderPageProps {
  readonly deckId: string;
  readonly isSyncing: boolean;
  readonly isDeckIncomplete: boolean;
  readonly activeDeckOpenError: ReturnType<
    typeof useDeckStore.getState
  >["deckOpenError"];
  readonly loadError: ReturnType<typeof useDeckStore.getState>["loadError"];
  readonly setActiveDeck: ReturnType<
    typeof useDeckStore.getState
  >["setActiveDeck"];
  readonly loadDecks: ReturnType<typeof useDeckStore.getState>["loadDecks"];
  /** The page deleted this deck itself and is on its way to the library. */
  readonly isLeaving: boolean;
}

function UnavailableBuilderPage({
  deckId,
  isSyncing,
  isDeckIncomplete,
  activeDeckOpenError,
  loadError,
  setActiveDeck,
  loadDecks,
  isLeaving,
}: UnavailableBuilderPageProps) {
  const retry = () => {
    if (activeDeckOpenError) {
      void setActiveDeck(deckId);
    } else {
      void loadDecks().then(() => setActiveDeck(deckId));
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <div className="flex-1 flex items-center justify-center">
        <DeckDepartureGate isLeaving={isLeaving}>
          <DeckUnavailableState
            isLoading={
              isSyncing ||
              (isDeckIncomplete && !activeDeckOpenError && !loadError)
            }
            loadError={failureToRetry(activeDeckOpenError, loadError)}
            errorSource={activeDeckOpenError ? "deck" : "list"}
            onRetry={retry}
          />
        </DeckDepartureGate>
      </div>
    </div>
  );
}

/** The builder: the main build's editor, or a build's while one is open (I-55 slice 3). */
export default function BuilderPage() {
  const { deckId } = useParams<{ deckId: string }>();
  const slug = useShownBuild(deckId);
  // A guest deck has one list: builds need an account, as every other deck of this page does. The
  // address says so from the first paint; the session, known later, would move the page.
  const canHaveBuilds = deckId !== GUEST_DECK_ID;
  return slug !== null && canHaveBuilds ? (
    <BuildScreenSlot deckId={deckId} slug={slug} />
  ) : (
    <MainBuildPage canHaveBuilds={canHaveBuilds} />
  );
}

function MainBuildPage({ canHaveBuilds }: { readonly canHaveBuilds: boolean }) {
  const t = useTranslations("builder");
  const searchLocale = toSearchLocale(useLocale());
  const params = useParams();
  const deckId = params.deckId as string;
  const { data: sessionData, status: sessionStatus } = useSession();

  const setActiveDeck = useDeckStore((s) => s.setActiveDeck);
  const addCard = useAddCardWithNotice();
  const nameOnPage = useShownDeckName();
  const removeCard = useDeckStore((s) => s.removeCard);
  const setCommander = useDeckStore((s) => s.setCommander);
  const setPartner = useDeckStore((s) => s.setPartner);
  const setCompanion = useDeckStore((s) => s.setCompanion);
  const updateCardCategory = useDeckStore((s) => s.updateCardCategory);
  const moveCardToZone = useDeckStore((s) => s.moveCardToZone);
  const renameDeck = useDeckStore((s) => s.renameDeck);
  const swapCardPrinting = useDeckStore((s) => s.swapCardPrinting);
  const addToMaybeboard = useDeckStore((s) => s.addToMaybeboard);
  const setManualBracket = useDeckStore((s) => s.setManualBracket);
  const decks = useDeckStore((s) => s.decks);
  const loadDecks = useDeckStore((s) => s.loadDecks);
  const reloadActiveDeck = useDeckStore((s) => s.reloadActiveDeck);
  // A deck deleted elsewhere: reading it again turns the page into "Deck not found".
  const duplicateDeck = useDeckDuplication({ onMissing: reloadActiveDeck });
  const handleDuplicate = useCallback(() => {
    const open = decks[deckId];
    if (open) void duplicateDeck(open);
  }, [duplicateDeck, deckId, decks]);
  const loadError = useDeckStore((s) => s.loadError);
  const deckOpenError = useDeckStore((s) => s.deckOpenError);
  const isSyncing = useDeckStore((s) => s.isSyncing);
  const isSavingPaused = useDeckStore((s) => s.isSavingPaused);
  const deck = decks[deckId] ?? null;
  const activeDeckOpenError =
    deckOpenError?.deckId === deckId ? deckOpenError : null;
  const isDeckIncomplete = deck !== null && isDeckStub(deck);
  const departure = useDeckDeparture();

  // Set active deck on mount
  useEffect(() => {
    if (deckId) void setActiveDeck(deckId);
  }, [deckId, setActiveDeck]);

  // If deck not in store (e.g. direct navigation / page refresh), load from DB
  useEffect(() => {
    if (deckId && deckId !== GUEST_DECK_ID && !deck && !isSyncing) {
      void loadDecks();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: only re-run when deckId changes; loadDecks is stable
  }, [deckId]);

  // Lazy-load Game Changers + Banlist (only on builder page, not globally)
  const { gameChangerNames, isLoaded: gcLoaded } = useGameChangersSet();
  const { bannedNames, isLoaded: banLoaded } = useBanlistSet(
    deck?.format ?? "commander"
  );
  const notAsCommanderNames = useNotAsCommanderNames(
    deck?.format ?? "commander"
  );
  const setNotAsCommanderNames = useDeckStore((s) => s.setNotAsCommanderNames);
  const setGameChangerNames = useDeckStore((s) => s.setGameChangerNames);
  const setBannedNames = useDeckStore((s) => s.setBannedNames);

  useEffect(() => {
    if (gcLoaded) setGameChangerNames(gameChangerNames);
  }, [gcLoaded, gameChangerNames, setGameChangerNames]);

  useEffect(() => {
    if (banLoaded) setBannedNames(bannedNames);
  }, [banLoaded, bannedNames, setBannedNames]);

  useEffect(() => {
    setNotAsCommanderNames(notAsCommanderNames);
  }, [notAsCommanderNames, setNotAsCommanderNames]);

  const stats = useMemo(() => {
    if (!deck) return null;
    return computeDeckStats(deck);
  }, [deck]);
  const {
    data: combos,
    isLoading: combosLoading,
    isError: combosUnavailable,
    isEnabled: combosLookedUp,
    dataUpdatedAt: combosUpdatedAt,
    refetch: lookUpCombosAgain,
  } = useCombos(deck);
  const bracketScore = useBracketScore(deck, combos);
  // The estimate the badge shows and its audit explains (I-77 slice 2).
  const bracketAssessment = useDeckBracketAssessment(deck);
  const comboData = comboDataOf({
    data: combos,
    isError: combosUnavailable,
    isEnabled: combosLookedUp,
  });
  const {
    result: aiResult,
    isLoading: aiLoading,
    error: aiError,
    denial: aiDenial,
    analyze: analyzeAI,
    detectedArchetype,
    analysedAt,
    ignoredSuggestions,
    ignoreSuggestion,
    clearIgnored,
  } = useAISuggestions();

  const {
    activeZone,
    setActiveZone,
    panelsOnScreen,
    showPanel,
    choosePair,
    filterState,
    showInDeck,
  } = useBuilderPanels(deck);

  // Search state
  const [searchText, setSearchText] = useState("");
  const {
    width: searchPanelWidth,
    handleMouseDown: handleSearchResize,
    handleKeyDown: handleSearchResizeKeyDown,
  } = useResizePanel({
    initialWidth: 300,
    minWidth: 220,
    maxWidth: 520,
    storageKey: "builder-search-panel-width",
  });
  const [filters, setFilters] = useState<Filters>(NO_SEARCH_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [searchPick, setSearchPick] = useState<SearchPick | null>(null);
  // CR 903.3: only the Commander variants have a commander. A pick left on when the deck changes
  // to another format would go on searching for one, with no button left to end it.
  const leadsWithCommander = getFormatConfig(
    deck?.format ?? "commander"
  ).hasCommander;
  if (searchPick !== null && !leadsWithCommander) setSearchPick(null);
  const commanderMode = searchPick === "commander";
  const partnerMode = searchPick === "partner";
  const companionMode = searchPick === "companion";

  // Search mode
  const [searchMode, setSearchMode] = useState<SearchMode>("name");
  const [describeSearch, setDescribeSearch] = useState(false);
  const [pinnedQuery, setPinnedQuery] = useState<string | null>(null);
  const [selectedSet, setSelectedSet] = useState<string>("");
  useWarmUpWhenIdle(setAutocompleteCode);
  useWarmUpWhenIdle(searchFiltersCode);
  const [colorFilter, setColorFilter] = useState<string[]>([]);
  const toggleColorFilter = useCallback((code: string) => {
    setColorFilter((prev) =>
      prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code]
    );
  }, []);
  // A tab starts afresh: the picks are toggled only from the Name tab, and a pick left on would
  // replace By Set's and By Color's query with nothing on screen to say so (I-37).
  const switchSearchTab = useCallback((mode: SearchMode) => {
    setSearchMode(mode);
    setSearchText("");
    setSelectedSet("");
    setColorFilter([]);
    setSearchPick(null);
  }, []);

  // Inline deck name editing
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);
  // The deck-name button that starts a rename; focus comes back to it when one ends.
  const nameButtonRef = useRef<HTMLButtonElement>(null);
  const renameHintId = useId();
  const resizeHintId = useId();

  const [showPlaytest, setShowPlaytest] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  // What the phone's toolbar reaches: the display sheet, the statistics, and the title bar's Share.
  const [showDisplay, setShowDisplay] = useState(false);
  const layoutButtonRef = useRef<HTMLButtonElement>(null);
  const statsPanelRef = useRef<HTMLElement>(null);
  const shareButtonRef = useRef<HTMLButtonElement>(null);
  const [printingCard, setPrintingCard] = useState<ScryfallCard | null>(null);

  // State for changing the printing/edition of an existing deck card
  const [deckCardForPrinting, setDeckCardForPrinting] =
    useState<DeckCard | null>(null);
  const [deckCardPrintingCard, setDeckCardPrintingCard] =
    useState<ScryfallCard | null>(null);

  // UI store — modals + keyboard signals
  const setShowExport = useUIStore((s) => s.setShowExportModal);
  const showImportModal = useUIStore((s) => s.showImportModal);
  const setShowImportModal = useUIStore((s) => s.setShowImportModal);

  // Input focus tracking — suppresses single-key shortcuts when typing
  const [isInputFocused, setIsInputFocused] = useState(false);

  const deckAnalysisCards = useMemo(
    () => [
      ...(deck?.commander ? [deck.commander] : []),
      ...(deck?.partner ? [deck.partner] : []),
      ...(deck?.cards ?? []),
    ],
    [deck]
  );

  const naturalSearchContext = useMemo(
    () =>
      buildNaturalLanguageSearchContext({
        format: deck?.format ?? "commander",
        commanderColorIdentity: deck?.commander?.colorIdentity ?? [],
        partnerColorIdentity: deck?.partner?.colorIdentity ?? [],
        hasCommander: deck?.commander != null,
        // CR 903.5e: only the command zone's rulebreaker widens the search.
        commandZoneNames: [deck?.commander?.name, deck?.partner?.name].filter(
          (name): name is string => name !== undefined
        ),
      }),
    [deck?.format, deck?.commander, deck?.partner]
  );
  const naturalSearchAllowed = nameSearchAllowsDescription({
    mode: searchMode,
    commanderMode,
    partnerMode,
    companionMode,
  });
  const describeActive = descriptionSearchIsActive(
    describeSearch,
    naturalSearchAllowed
  );
  const identityScope = useCommanderIdentityScope({
    deckId,
    deck: naturalSearchContext,
    nameSearchAllowed: naturalSearchAllowed,
    describedQueryRuns: pinnedQuery !== null,
  });

  useEffect(() => {
    if (naturalSearchAllowed) return;
    setDescribeSearch(false);
    setPinnedQuery(null);
  }, [naturalSearchAllowed]);

  const syntaxQuery = buildSearchQueryFromMode({
    mode: searchMode,
    searchText,
    filters,
    selectedSet,
    colorFilter,
    commanderMode,
    partnerMode,
    companionMode,
    deckCommander: deck?.commander ?? null,
    format: deck?.format,
    identityScope: identityScope.clause,
  });
  const query = searchQueryOrPinned(pinnedQuery, syntaxQuery);

  // Set and colour search show no filters panel, so a "Collection only" left on there must not
  // filter a list whose toggle the player cannot see.
  const collectionOnly =
    searchMode === "name" && filters.collectionOnly === true;
  const searchResults = useCardSearchResults(query, {
    collectionOnly,
    sessionStatus,
  });
  const searchLoading = searchResults.isLoading;
  // "Clear filters" removes itself on the press, so focus moves to the search field instead of
  // falling to <body>.
  const searchControlsRef = useRef<HTMLDivElement>(null);
  const clearFilters = useCallback(() => {
    setFilters(NO_SEARCH_FILTERS);
    focusSearchField(searchControlsRef.current);
  }, []);
  const emptyResultNextStep = emptySearchNextStep(
    {
      tab: searchMode,
      picking: commanderMode || partnerMode || companionMode,
      pinned: pinnedQuery !== null,
      filters,
      collectionOnly,
    },
    clearFilters
  );

  // The start panel's first step. On a phone the search is its own tab, hidden until opened, so
  // `flushSync` shows it before its field takes focus; a focus set later, outside the press, would
  // not bring up the keyboard in iOS Safari.
  const startSearching = (pick: SearchPick | null) => {
    flushSync(() => {
      showPanel("search");
      // The picks run from the Name tab only. Already there, the typed text stays as it is.
      if (searchMode !== "name") switchSearchTab("name");
      setSearchPick(pick);
    });
    focusSearchField(searchControlsRef.current);
  };
  const showSearchField = useShowSearchField(showPanel, searchControlsRef);
  const { startPanelWanted, dismissStartPanel } = useOnboardingContext();
  // Where focus goes when the control that had it left with the start panel.
  const deckNameButton = useCallback(() => nameButtonRef.current, []);

  const handleSearch = useCallback((text: string) => {
    setSearchText(text);
    if (text.trim().length > 0) setPinnedQuery(null);
  }, []);

  const handleDescribeActive = useCallback((active: boolean) => {
    setDescribeSearch(active);
  }, []);

  const handleNaturalQuery = useCallback((nextQuery: string) => {
    setPinnedQuery(nextQuery);
  }, []);

  const pairingType = deck?.pairingType;
  const handleCardClick = useCallback(
    (card: ScryfallCard) => {
      if (searchPick === null) {
        setPrintingCard(card);
        return;
      }
      // The pick ends with the card in its slot: left on, the next press would replace the
      // commander. A later pick the player started is not this one's to end.
      const endOnceSeated = () => {
        const openDeck = useDeckStore.getState().getActiveDeck();
        if (!pickIsSeated(searchPick, openDeck, card)) return;
        setSearchPick((now) => (now === searchPick ? null : now));
      };
      const seating = seatPickedCard(
        { pick: searchPick, card, pairingType },
        { setCommander, setPartner, setCompanion }
      );
      // A commander or a partner shows at once; a companion shows once saved.
      endOnceSeated();
      void seating.then(endOnceSeated);
    },
    [setCommander, setPartner, setCompanion, searchPick, pairingType]
  );

  const handlePrintingSelect = useCallback(
    (card: ScryfallCard) => {
      void addCard(card, { zone: activeZone, printing: "explicit" });
      setPrintingCard(null);
    },
    [addCard, activeZone]
  );

  // Open printing selector when clicking a card in the deck grid
  const handleDeckCardClick = useCallback(async (deckCard: DeckCard) => {
    try {
      const { getCardByNameFuzzy } = await import("@/lib/scryfall/client");
      const scryfallCard = await getCardByNameFuzzy(deckCard.name);
      setDeckCardForPrinting(deckCard);
      setDeckCardPrintingCard(scryfallCard);
    } catch {
      logger.warn("Could not find card", "builder", deckCard.name);
    }
  }, []);

  // Update the printing in place so deck-building metadata and identity stay stable.
  const handleDeckCardPrintingSelect = useCallback(
    async (newCard: ScryfallCard) => {
      if (!deckCardForPrinting) return;
      await swapCardPrinting(deckCardForPrinting.id, newCard);
      setDeckCardForPrinting(null);
      setDeckCardPrintingCard(null);
    },
    [deckCardForPrinting, swapCardPrinting]
  );

  // Keyboard shortcuts — global listener
  useKeyboardShortcuts({
    searchResults: searchResults.cards,
    onAddCard: handleCardClick,
    isInputFocused,
  });

  const [aiArchetypeOverride, setAIArchetypeOverride] = useState<
    import("@/lib/ai/archetypes").Archetype | null
  >(null);
  const [aiBudgetPerCard, setAIBudgetPerCard] = useState<number | null>(null);
  const [aiBrief, setAIBrief] = useState<DeckBrief>({
    theme: "",
    playPattern: "",
    dislikes: "",
  });

  const handleAIAnalyze = useCallback(() => {
    if (!deck || !stats) return;
    void analyzeAI(deck, stats, bracketScore, {
      archetypeOverride: aiArchetypeOverride,
      budgetPerCard: aiBudgetPerCard,
      brief: aiBrief,
    });
  }, [
    deck,
    stats,
    bracketScore,
    analyzeAI,
    aiArchetypeOverride,
    aiBudgetPerCard,
    aiBrief,
  ]);

  const handleAIQuestion = useCallback(
    (question: DeckQuestion) => {
      if (!deck || !stats) return;
      void analyzeAI(deck, stats, bracketScore, {
        archetypeOverride: aiArchetypeOverride,
        budgetPerCard: aiBudgetPerCard,
        brief: aiBrief,
        question,
      });
    },
    [
      deck,
      stats,
      bracketScore,
      analyzeAI,
      aiArchetypeOverride,
      aiBudgetPerCard,
      aiBrief,
    ]
  );

  const handleSnapshotRestore = useCallback(() => {
    // The listing keeps an already open deck, so it cannot show the restore.
    void reloadActiveDeck();
  }, [reloadActiveDeck]);

  const handlePackageApplied = useCallback(async () => {
    await reloadActiveDeck();
  }, [reloadActiveDeck]);

  const handleAIAddCard = useCallback(
    (cardName: string) => {
      void import("@/lib/scryfall/client")
        .then(({ getCardByName }) =>
          addNamedCardToZone(cardName, activeZone, {
            lookup: getCardByName,
            addCard,
            onLookupError: (name) =>
              logger.warn("Could not find card", "builder", name),
          })
        )
        .catch(() => logger.warn("Could not find card", "builder", cardName));
    },
    [addCard, activeZone]
  );

  const addFromSearch = useCallback(
    async (searchCard: ScryfallCard, zone: DeckZone): Promise<boolean> => {
      const result = await addCard(searchCard, { zone });
      return result.kind === "added";
    },
    [addCard]
  );

  const dropSearchCard = useCallback(
    (searchCard: ScryfallCard, overId: string) => {
      void addFromSearch(searchCard, searchDropZone(overId, activeZone));
    },
    [addFromSearch, activeZone]
  );

  const handleAddToZone = useCallback(
    (searchCard: ScryfallCard, zone: DeckZone) =>
      addFromSearch(searchCard, zone),
    [addFromSearch]
  );

  const moveIntraDeck = useCallback(
    (
      cardId: string,
      overId: string,
      sourceCategory: string | undefined,
      deckCards: readonly DeckCard[]
    ) => {
      const categoryFromDrop = getCategoryFromDropId(overId);
      if (categoryFromDrop && categoryFromDrop !== sourceCategory) {
        void updateCardCategory(cardId, categoryFromDrop as CardCategory);
        return;
      }

      if (overId.startsWith("deck-card-")) {
        const targetCardId = overId.replace("deck-card-", "");
        const targetCard = deckCards.find((c) => c.id === targetCardId);
        if (targetCard && targetCard.category !== sourceCategory) {
          void updateCardCategory(cardId, targetCard.category);
        }
      }
    },
    [updateCardCategory]
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over) return;

      const overId = over.id.toString();
      const searchCard = active.data.current?.card as ScryfallCard | undefined;
      if (searchCard) {
        dropSearchCard(searchCard, overId);
        return;
      }

      const cardId = active.data.current?.cardId as string | undefined;
      if (cardId) {
        const sourceCategory = active.data.current?.sourceCategory as
          string | undefined;
        const targetZone = explicitDropZone(overId);
        if (targetZone) {
          void moveCardToZone(cardId, targetZone);
          return;
        }
        moveIntraDeck(cardId, overId, sourceCategory, deck?.cards ?? []);
      }
    },
    [dropSearchCard, moveIntraDeck, deck, moveCardToZone]
  );

  if (!deck || isDeckIncomplete) {
    return (
      <UnavailableBuilderPage
        deckId={deckId}
        isSyncing={isSyncing}
        isDeckIncomplete={isDeckIncomplete}
        activeDeckOpenError={activeDeckOpenError}
        loadError={loadError}
        setActiveDeck={setActiveDeck}
        loadDecks={loadDecks}
        isLeaving={departure.isLeaving}
      />
    );
  }

  const shownName = nameOnPage(deck.name);

  const handleStartEditName = () => {
    setNameInput(shownName);
    setIsEditingName(true);
    setIsInputFocused(true);
    setTimeout(() => {
      nameInputRef.current?.focus({ preventScroll: true });
      nameInputRef.current?.select();
    }, 0);
  };

  // Every way out of a rename comes through here. The field unmounts and React fires no blur for
  // it, so the flag that holds the shortcuts off has to be cleared with it (I-37).
  const endDeckRename = () => {
    setIsEditingName(false);
    setIsInputFocused(false);
  };

  const commitDeckName = (rawName: string) => {
    const trimmed = rawName.trim();
    endDeckRename();
    if (!trimmed || trimmed === shownName) return;
    void renameDeck(deckId, trimmed);
  };

  // Enter, Escape and the Save button end a rename from inside the title bar, so focus goes back
  // to the deck name instead of falling to the top of the page (WCAG 2.2 SC 2.4.3,
  // https://www.w3.org/TR/WCAG22/#focus-order, read 2026-11-26). `flushSync` mounts the button
  // before it takes focus.
  const endDeckRenameOnName = (end: () => void) => {
    flushSync(end);
    nameButtonRef.current?.focus();
  };

  // Escape cancels from the field or the Save button. The key is spent here: the page's own
  // Escape would clear the search as well.
  const cancelDeckRenameOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    endDeckRenameOnName(endDeckRename);
  };

  // The field and its Save button are one rename: focus moving between them keeps it open, so a
  // keyboard player can reach the button. Focus leaving both (Tab, Shift+Tab, a click elsewhere)
  // saves, and stays where the player put it.
  const commitDeckNameOnLeave = (event: FocusEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    commitDeckName(nameInputRef.current?.value ?? nameInput);
  };

  // I-117 requirement 3.2: in the phone's More sheet, inside "More actions" on a tablet, inline
  // elsewhere. A phone has quick add in its toolbar, so its sheet passes none.
  const secondaryToolbarActions = (quickAdd?: ReactNode) => (
    <>
      {deckId !== GUEST_DECK_ID && (
        <button
          type="button"
          onClick={handleDuplicate}
          className={TITLE_ACTION_CLASS}
        >
          <Copy className="w-3 h-3" />
          <span className="hidden sm:inline">
            {t("actionLabels.duplicate")}
          </span>
        </button>
      )}
      <DeleteDeckButton deckId={deckId} departure={departure} />
      {/* Bulk edit — edit deck as plain text */}
      <BulkEditButton deck={deck} className={TITLE_ACTION_CLASS} />
      {quickAdd}
      {/* Shortcut list — reachable without "?", which a player can turn off */}
      <KeyboardShortcutsTrigger
        className={TITLE_ACTION_CLASS}
        labelClassName="hidden sm:inline"
      />
      {/* Visibility toggle — public / private */}
      {deckId !== GUEST_DECK_ID && (
        <DeckVisibilityToggle
          deckId={deckId}
          initialIsPublic={deck.isPublic ?? false}
          username={
            (sessionData?.user as { username?: string } | undefined)?.username
          }
        />
      )}
    </>
  );

  const quickAddButton = (
    <QuickAddButton onPress={() => setShowQuickAdd(true)} />
  );

  const startPanel = startPanelWanted && !deckHoldsACard(deck) && (
    <StartPanel
      leadsWithCommander={leadsWithCommander}
      onSearch={() => startSearching(leadsWithCommander ? "commander" : null)}
      onImport={() => setShowImportModal(true)}
      onSampleOpened={() => deckNameButton()?.focus()}
      onDismiss={() => {
        dismissStartPanel();
        deckNameButton()?.focus();
      }}
    />
  );

  return (
    <DeckDragArea activeZone={activeZone} onDragEnd={handleDragEnd}>
      <BuilderFrame deckId={deckId} showInDeck={showInDeck}>
        <SavingPauseSlot />
        {/* Deck title bar */}
        <div className="flex items-center gap-2 border-b border-[var(--line)] px-3 py-1 sm:py-2 md:gap-3 md:px-6">
          {/* Icon-only, so it needs its own accessible name: a screen reader
              announced this as "link" with no name at all. It also left the
              e2e suite unable to target it — `a[href$="/decks"]` matches the
              header's "My Decks" nav link too, and `.first()` picked that one,
              so the test named "back navigation" never touched this control.
              `size-6` gives the 16 px arrow the 24 px target of WCAG 2.2
              SC 2.5.8 (https://www.w3.org/TR/WCAG22/#target-size-minimum,
              read 2026-11-26), and `-mx-1` takes the 8 px back from the
              padding and the gap, so nothing after it moves. */}
          <ButtonLink
            href="/decks"
            variant="ghost"
            size="icon"
            aria-label={t("actions.backToDecks")}
            className="-mx-1 size-6 shrink-0 p-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </ButtonLink>
          {isEditingName ? (
            <div
              className="flex items-center gap-1.5 flex-1 min-w-0"
              onBlur={commitDeckNameOnLeave}
            >
              <input
                ref={nameInputRef}
                aria-label={t("actions.rename")}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onFocus={() => setIsInputFocused(true)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    endDeckRenameOnName(() =>
                      commitDeckName(event.currentTarget.value)
                    );
                  }
                  cancelDeckRenameOnEscape(event);
                }}
                className="flex-1 text-sm font-semibold bg-transparent border-b border-[var(--border)] focus-visible:border-[var(--focus-ring)] text-[var(--text-primary)] min-w-0"
                maxLength={200}
              />
              {/* Icon-only, so it carries its own name; a screen reader
                  announced a bare "button" (design audit S10). `size-6` is
                  the 24 px target of WCAG 2.2 SC 2.5.8
                  (https://www.w3.org/TR/WCAG22/#target-size-minimum, read
                  2026-11-26); the field beside it is `flex-1`, so it gives up
                  the extra width and the bar keeps its height. */}
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("actions.confirmRename")}
                onClick={() =>
                  endDeckRenameOnName(() =>
                    commitDeckName(nameInputRef.current?.value ?? nameInput)
                  )
                }
                onKeyDown={cancelDeckRenameOnEscape}
                // Safari and Firefox on macOS never focus a clicked button, so the field's blur
                // would save and close the row before this click lands. Keeping focus in the
                // field lets the click end the rename and return focus to the deck name.
                onMouseDown={(event) => event.preventDefault()}
                className="size-6 shrink-0 p-0"
              >
                <Check className="w-3.5 h-3.5" />
              </Button>
            </div>
          ) : (
            // The page's title holds the button, not the other way round: a
            // button's content is one label, with no heading in it to jump to.
            <h1 className="flex min-w-0">
              <button
                ref={nameButtonRef}
                type="button"
                onClick={handleStartEditName}
                className="group flex min-w-0 items-center gap-1.5 text-left"
                aria-describedby={renameHintId}
              >
                {/* Truncates (I-117 requirement 3.2). Under a finger it takes a
                    second line in the bar's 44 px; a press shows it all, in its field. */}
                <span className="truncate text-base font-semibold tracking-tight text-[var(--text-primary)] [@media(pointer:coarse)]:line-clamp-2 [@media(pointer:coarse)]:leading-tight [@media(pointer:coarse)]:wrap-anywhere [@media(pointer:coarse)]:whitespace-normal">
                  {shownName}
                </span>
                {/* Shown on keyboard focus too: on hover alone, a keyboard
                    player never saw the cue (design audit S10), nor a finger. */}
                <Pencil className="w-3 h-3 [@media(hover:none)]:shrink-0 text-[var(--text-secondary)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity" />
              </button>
            </h1>
          )}
          <span id={renameHintId} hidden>
            {t("actions.rename")}
          </span>
          {/* The status chip of the theme, `--accent-text` on `--accent-soft`
              (at least 4.5:1 in both themes, held by `src/components/landing/contrast.test.ts`),
              in place of raw `text-purple-400` (design audit S10). The
              transparent border keeps the chip's size and draws its edge in
              forced-colors mode, which drops the fill. */}
          {deck.isAIGenerated && (
            <span className="text-xs px-1.5 py-0.5 rounded border border-transparent bg-[var(--accent-soft)] text-[var(--accent-text)]">
              {t("badges.ai")}
            </span>
          )}
          <DeckCardCount
            cardCount={countDeckCards(deck)}
            rule={deckSizeRuleInFormat(deck)}
            separator=" / "
            // The summary bar says it on a phone, under every panel.
            className="shrink-0 text-[0.8125rem] whitespace-nowrap tabular-nums max-sm:hidden"
          />
          {/* While saving is paused, the notice above says so instead. */}
          <DeckSaveIndicator
            saving={isSyncing && !isSavingPaused}
            label={t("saving")}
          />
          <div className="ml-auto flex shrink-0 items-center gap-0.5">
            {/* Playtest deck — a primary action: 44 px on a coarse pointer
                through TITLE_ACTION_CLASS (I-117 requirement 3.2) */}
            <button
              type="button"
              onClick={() => setShowPlaytest(true)}
              className={cn(TITLE_ACTION_CLASS, "relative")}
            >
              <Dices className="w-3 h-3" />
              <span className="max-sm:sr-only">
                {t("actionLabels.playtest")}
              </span>
            </button>
            {/* Export deck */}
            <button
              type="button"
              onClick={() => setShowExport(true)}
              className={cn(TITLE_ACTION_CLASS, "relative")}
            >
              <Download className="w-3 h-3" />
              <span className="max-sm:sr-only">{t("actionLabels.export")}</span>
            </button>
            {/* Share link — a guest deck lives in the browser only, so it has none */}
            {deckId !== GUEST_DECK_ID && (
              <SharePopover
                deckId={deckId}
                initialShareEnabled={deck.shareEnabled}
                labelClassName="hidden sm:inline"
                triggerRef={shareButtonRef}
              />
            )}
            <div className="hidden items-center gap-0.5 sm:max-md:flex lg:flex">
              {secondaryToolbarActions(quickAddButton)}
            </div>
            <BuilderToolbarOverflow>
              {secondaryToolbarActions(quickAddButton)}
            </BuilderToolbarOverflow>
          </div>
        </div>

        {/* 3-panel layout — desktop: side by side; tablet: two of them; phone: one, over its toolbar */}
        <div
          ref={keepPanelScroll}
          className={panelsLayoutClass(panelsOnScreen.beside)}
        >
          {/* Panel 1: Search (resizable on desktop, full-width on mobile) */}
          <motion.div
            // I-117 requirement 3.1: the player's width only from `lg` up; an
            // inline `width` beat `max-lg:w-full` and left a 300 px column on a phone.
            style={searchPanelStyle(searchPanelWidth)}
            className={cn(
              "relative flex shrink-0 flex-col bg-[var(--background)]",
              SEARCH_PANEL_SCROLL_CLASS,
              "lg:w-[var(--search-w)] lg:min-w-[220px] lg:max-w-[520px]",
              MOBILE_PANEL_CLASS,
              "max-lg:z-20 max-lg:w-full md:max-lg:border-r md:max-lg:border-[var(--line)]",
              panelVisibilityClass("search", panelsOnScreen)
            )}
            onFocus={() => showPanel("search")}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div
              ref={searchControlsRef}
              className="space-y-2 border-b border-[var(--line)] p-3 md:space-y-3 md:p-4"
            >
              {/* Search mode tabs */}
              <SegmentedControl
                aria-label={t("searchModes.label")}
                options={SEARCH_MODES.map((mode) => ({
                  value: mode,
                  label: t(searchModeKey(mode)),
                }))}
                value={searchMode}
                onChange={switchSearchTab}
                size="md"
                fullWidth
              />

              {/* Mode-specific controls */}
              {searchMode === "name" && (
                <>
                  <BuilderDescribedSearch
                    describeActive={describeActive}
                    allowed={naturalSearchAllowed}
                    searchLoading={searchLoading}
                    context={naturalSearchContext}
                    locale={searchLocale}
                    onSearch={handleSearch}
                    onFocus={() => setIsInputFocused(true)}
                    onBlur={() => setIsInputFocused(false)}
                    onActiveChange={handleDescribeActive}
                    onRunQuery={handleNaturalQuery}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowFilters((f) => !f)}
                      className="min-h-6 text-xs whitespace-nowrap text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                    >
                      {t(
                        showFilters
                          ? "filtersToggle.hide"
                          : "filtersToggle.show"
                      )}
                    </button>
                    <div className="ml-auto">
                      <BuilderNameSearchModeBar
                        deck={deck}
                        commanderMode={commanderMode}
                        partnerMode={partnerMode}
                        companionMode={companionMode}
                        onToggleCommander={() =>
                          setSearchPick((p) => togglePick(p, "commander"))
                        }
                        onTogglePartner={() =>
                          setSearchPick((p) => togglePick(p, "partner"))
                        }
                        onToggleCompanion={() =>
                          setSearchPick((p) => togglePick(p, "companion"))
                        }
                      />
                    </div>
                  </div>
                  {showFilters && (
                    <SearchFiltersSlot
                      filters={filters}
                      onChange={setFilters}
                    />
                  )}
                  {companionMode && <CompanionPickHint format={deck.format} />}
                  <CommanderIdentityChip
                    state={identityScope.chip}
                    onToggle={identityScope.toggle}
                  />
                </>
              )}

              {searchMode === "set" && (
                <SetAutocompleteSlot
                  value={selectedSet}
                  onChange={(code) => setSelectedSet(code)}
                  onClear={() => setSelectedSet("")}
                />
              )}

              {searchMode === "color" && (
                <div className="space-y-2">
                  <SearchBar
                    onSearch={handleSearch}
                    isLoading={searchLoading}
                    placeholder={t("searchFilterPlaceholder")}
                    showKeyboardHint={false}
                    onFocus={() => setIsInputFocused(true)}
                    onBlur={() => setIsInputFocused(false)}
                  />
                  <BuilderColorSearchPicker
                    selected={colorFilter}
                    onToggle={toggleColorFilter}
                  />
                </div>
              )}
            </div>

            <div className={SEARCH_RESULTS_SCROLL_CLASS}>
              <CardSearchHelpSlot
                typed={describeActive ? "" : searchText}
                wanted={isInputFocused}
              />
              <SearchResults
                cards={searchResults.cards}
                isLoading={searchLoading}
                error={searchResults.error}
                totalCards={searchResults.totalCards}
                collectionOnly={searchResults.collectionOnly}
                onCardClick={handleCardClick}
                press={searchPick ?? "printing"}
                onAddToMaybeboard={addToMaybeboard}
                onAddToZone={handleAddToZone}
                draggable={true}
                executedQuery={pinnedQueryLabel(pinnedQuery)}
                nextStep={emptyResultNextStep}
                waitingFor={searchWaitingFor(searchMode, query)}
              />
            </div>
          </motion.div>

          {/* Resize handle between panel 1 and 2 — hidden on mobile. A native
              button: jsx-a11y 6.10 (and Sonar S6845/S6847) count a focusable
              separator as non-interactive, so the WAI-ARIA window splitter
              cannot carry the drag and arrow-key listeners. The `before:` box
              widens the 1px line into a 9px grab area. */}
          <button
            type="button"
            aria-label={t("actions.resizePanel")}
            onMouseDown={handleSearchResize}
            onKeyDown={handleSearchResizeKeyDown}
            className="hidden lg:block relative z-10 h-auto w-px shrink-0 self-stretch overflow-visible border-0 bg-[var(--line)] p-0 cursor-col-resize transition-colors hover:bg-[var(--text-secondary)] active:bg-[var(--text-primary)] before:absolute before:inset-y-0 before:-left-1 before:-right-1"
            aria-describedby={resizeHintId}
          >
            <span id={resizeHintId} hidden>
              {t("actions.resizeHint")}
            </span>
          </button>

          {/* Panel 2: Deck Editor (flex-1) */}
          <motion.div
            className={cn(
              "flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--background)]",
              MOBILE_PANEL_CLASS,
              panelVisibilityClass("deck", panelsOnScreen)
            )}
            onFocus={() => showPanel("deck")}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.1 }}
          >
            {/* Over the cards it is about, not in the title bar, which has no room left in French.
                First, so that nothing that loads later moves it. */}
            {canHaveBuilds && (
              <div className="flex shrink-0 border-b border-[var(--line)] px-1 md:px-2">
                <BuildSwitcher deckId={deckId} />
              </div>
            )}

            {stats && (
              <DeckProblemsSlot
                key={deckId}
                deck={deck}
                stats={stats}
                isSaving={isSyncing}
              />
            )}

            <MotionFeatures load={loadLayoutMotionFeatures}>
              <DeckEditor
                deck={deck}
                onRemoveCard={removeCard}
                onCardClick={handleDeckCardClick}
                className="flex-1 overflow-hidden"
                activeZone={activeZone}
                onActiveZoneChange={setActiveZone}
                filterState={filterState}
                display={{
                  isOpen: showDisplay,
                  onClose: () => setShowDisplay(false),
                  buttonRef: layoutButtonRef,
                }}
                startPanel={startPanel}
              />
            </MotionFeatures>

            {stats && (
              <FirstBuildChecklistSlot
                key={`${deckId}-first`}
                deck={deck}
                stats={stats}
                isSaving={isSyncing}
                tools={{
                  onSearch: startSearching,
                  onDrawHand: () => setShowPlaytest(true),
                }}
                onHidden={() => deckNameButton()?.focus()}
              />
            )}
          </motion.div>

          {/* Panel 3: Stats (280px on desktop, full-width on mobile) */}
          <motion.section
            ref={statsPanelRef}
            aria-label={t("phoneToolbar.statistics")}
            // The phone's More sheet moves the focus here; Tab does not stop.
            tabIndex={-1}
            className={cn(
              "flex w-[300px] outline-none shrink-0 flex-col overflow-y-auto border-[var(--line)] bg-[var(--background)] md:border-l",
              FLAT_PANELS_CLASS,
              MOBILE_PANEL_CLASS,
              "max-lg:w-full",
              panelVisibilityClass("stats", panelsOnScreen),
              STATS_BESIDE_CARD_PANEL_CLASS
            )}
            onFocus={() => showPanel("stats")}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: 0.15 }}
          >
            {/* Not above the panels, where it took its height from the cards (I-37, I-117). */}
            <div className="px-2 py-2">
              <DataAsOfLine facts={currentDataAsOfFacts()} />
            </div>
            <DeckDetailsPanel deck={deck} />

            {/* The brackets and the Game Changers they count are Commander's. */}
            {getFormatConfig(deck.format).hasBracketScoring && (
              <>
                <BracketIndicator
                  score={bracketScore}
                  assessment={bracketAssessment}
                  comboData={comboData}
                  targetBracket={deck.targetBracket}
                  manualBracket={deck.manualBracket}
                  onManualBracketChange={(b) => setManualBracket(b)}
                />

                <GameChangersBadge
                  count={stats?.gameChangersCount ?? 0}
                  names={stats?.gameChangersList ?? []}
                  targetBracket={deck.targetBracket}
                />
              </>
            )}

            <SnapshotsPanel
              deckId={deckId}
              currentDeck={deck}
              onRestore={handleSnapshotRestore}
            />

            <CardPackagesPanel
              deckId={deckId}
              cards={deck.cards}
              onApplied={handlePackageApplied}
            />

            {/* The suggestions are written for a Commander deck and wait for its
                commander (`/api/ai/suggest`), so another format, which could
                never have them, is not told to add one. */}
            {leadsWithCommander && (
              <AISuggestionsPanelSlot
                result={aiResult}
                isLoading={aiLoading}
                error={aiError}
                denial={aiDenial}
                onAnalyze={handleAIAnalyze}
                onAddCard={handleAIAddCard}
                onRemoveCard={(cardName) => {
                  const card = deck?.cards.find((c) => c.name === cardName);
                  if (card) void removeCard(card.id);
                }}
                disabled={!deck?.commander}
                detectedArchetype={detectedArchetype}
                archetypeOverride={aiArchetypeOverride}
                onArchetypeChange={setAIArchetypeOverride}
                budgetPerCard={aiBudgetPerCard}
                onBudgetPerCardChange={setAIBudgetPerCard}
                currentCardNames={deck.cards.map((card) => card.name)}
                currentCards={deck.cards}
                brief={aiBrief}
                onBriefChange={setAIBrief}
                onAskQuestion={handleAIQuestion}
                analysedAt={analysedAt}
                ignoredSuggestions={ignoredSuggestions}
                onIgnoreSuggestion={ignoreSuggestion}
                onClearIgnored={clearIgnored}
              />
            )}

            <CombosPanel
              combos={combos}
              isLoading={combosLoading}
              isUnavailable={combosUnavailable}
              onRetry={() => void lookUpCombosAgain()}
              isEnabled={combosLookedUp}
              observedAt={
                combosUpdatedAt ? new Date(combosUpdatedAt) : undefined
              }
            />

            {/* What other players put beside this commander: nothing to read
                in a format that has none. */}
            {leadsWithCommander && (
              <>
                <MetaPanel
                  commanderName={deck.commander?.name ?? null}
                  deckCardNames={new Set(deck.cards.map((c) => c.name))}
                  onAddCard={handleAIAddCard}
                />

                <MetaTrendsView commanderName={deck.commander?.name ?? null} />
              </>
            )}

            <CollectionStatsPanel deck={deck} />

            <DeckStats
              stats={stats}
              format={deck.format}
              sizeRule={deckSizeRuleInFormat(deck)}
              cards={deckAnalysisCards}
              targetBracket={deck.targetBracket}
              manaBaseDeck={deck}
            />

            {/* The library is deck.cards: the commander rows of
                deckAnalysisCards are in the command zone, not drawn. */}
            <DrawOddsPanelSlot deck={deck} />
            <OpeningSimulationSlot deck={deck} />
          </motion.section>

          {/* The bar under the panels: a phone's toolbar, a tablet's pairs */}
          <BuilderPhoneControls
            deckId={deckId}
            activePanel={panelsOnScreen.phonePanel}
            onShowPanel={showPanel}
            statsPanelRef={statsPanelRef}
            onQuickAdd={() => setShowQuickAdd(true)}
            onLayout={() => {
              // The sheet lays out the main deck only.
              setActiveZone("main");
              setShowDisplay(true);
            }}
            layoutButtonRef={layoutButtonRef}
            onPlaytest={() => setShowPlaytest(true)}
            onExport={() => setShowExport(true)}
            onShare={
              deckId === GUEST_DECK_ID
                ? undefined
                : () => {
                    // The title bar's own button, so that one popover holds the link.
                    shareButtonRef.current?.focus();
                    shareButtonRef.current?.click();
                  }
            }
          >
            {secondaryToolbarActions()}
          </BuilderPhoneControls>
          <BuilderPanelPairBar
            beside={panelsOnScreen.beside}
            onSelect={choosePair}
          />
        </div>
        <DeckSummaryBar
          deck={deck}
          assessment={bracketAssessment}
          comboData={comboData}
        />
      </BuilderFrame>

      {/* Quick add, for the title bar's button, the phone's toolbar and Ctrl/Cmd+K */}
      <QuickAddPaletteHost
        open={showQuickAdd}
        onOpenChange={setShowQuickAdd}
        scope={{
          legality: getFormatConfig(deck.format).scryfallLegality,
          identityClause: identityScope.clause,
        }}
        onAdd={handleAddToZone}
        zone={activeZone}
        builder={{
          // The description search keeps no text for "Clear the card search".
          searchText: describeActive ? "" : searchText,
          searchResults: searchResults.cards,
          onAddResult: handleCardClick,
          onOpenSearch: showSearchField,
          onShowDeck: () => showPanel("deck"),
        }}
      />

      {/* Toast notifications */}

      {/* Keyboard shortcuts modal */}
      <KeyboardShortcutsModalSlot />
      <ExternalCardDropTarget zone={activeZone} />

      {/* Playtest modal — mounted closed, so its code loads once the builder is idle */}
      {deck && (
        <PlaytestModalSlot
          deck={deck}
          open={showPlaytest}
          onClose={() => setShowPlaytest(false)}
        />
      )}

      {/* Export modal — mounted closed, so its code loads once the builder is idle */}
      {deck && <ExportModalSlot deck={deck} />}

      {/* Import modal — controlled via UI store (Cmd+I) */}
      <ImportDialogSlot
        open={showImportModal}
        onOpenChange={setShowImportModal}
        returnFocusFallback={deckNameButton}
      />

      {/* Printing selector modal — for adding a card from search results */}
      <PrintingSelectorModalSlot
        card={printingCard}
        onSelect={handlePrintingSelect}
        onClose={() => setPrintingCard(null)}
      />

      {/* Printing selector modal — for replacing a deck card's edition/art */}
      <PrintingSelectorModalSlot
        card={deckCardPrintingCard}
        onSelect={handleDeckCardPrintingSelect}
        onClose={() => {
          setDeckCardForPrinting(null);
          setDeckCardPrintingCard(null);
        }}
      />
    </DeckDragArea>
  );
}
