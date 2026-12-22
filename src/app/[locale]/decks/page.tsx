"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { useInitContext } from "@/components/providers/InitProvider";
import { useBoundedSession } from "@/hooks/useBoundedSession";
import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeftRight,
  ListFilter,
  Loader2,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { CommanderRulesNotice } from "@/components/deck/CommanderRulesNotice";
import { DeckWizardSlot } from "@/components/deck/DeckWizardSlot";
import { EmptyLibraryPanel } from "@/components/deck/EmptyLibraryPanel";
import { HomeDeckCard } from "@/components/deck/HomeDeckCard";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { IDLE_HEADER_DECK_ACTIONS } from "@/components/layout/header-deck-actions-state";
import { useImportIntoNewDeck } from "@/components/layout/use-import-into-new-deck";
import { useDeckStore } from "@/lib/deck/store";
import { useDeckCreateFailureReport } from "@/hooks/useDeckFailureReport";
import { useDeckDeletion } from "@/hooks/useDeckDeletion";
import { useDeckDuplication } from "@/hooks/useDeckDuplication";
import { useDecksListingPreferences } from "@/hooks/useDecksListingPreferences";
import { DeckListTable } from "@/components/deck/DeckListTable";
import { DecksHomeActions } from "@/components/deck/DecksHomeActions";
import { DecksHomeControls } from "@/components/deck/DecksHomeControls";
import { DeckCardFilterFields } from "@/components/deck/DeckCardFilterFields";
import { DeckComparisonPanel } from "@/components/deck/DeckComparisonPanel";
import { DeckTraitFilterFields } from "@/components/deck/DeckTraitFilterFields";
import { useLibraryCardSearch } from "@/hooks/useLibraryCardSearch";
import {
  hasCardFilter,
  librarySourceDecks,
  NO_CARD_FILTER,
} from "@/lib/deck/library-card-filter";
import { DeckFolderControls } from "@/components/deck/DeckFolderControls";
import { LibraryTool } from "@/components/deck/LibraryTool";
import { DeckListRefreshNotice } from "@/components/deck/DeckListRefreshNotice";
import { GuestDeckClaimOffer } from "@/components/deck/GuestDeckClaimOffer";
import { NewDeckFormatSelect } from "@/components/deck/NewDeckFormatSelect";
import {
  LIBRARY_GRID_CLASS,
  LibraryCardSkeleton,
} from "@/components/layout/RouteSkeleton";
import { Input } from "@/components/ui/Input";
import { deriveLibraryView } from "@/lib/deck/deck-library-view";
import {
  filterDecksByTraits,
  NO_TRAIT_FILTER,
  traitConditionCount,
} from "@/lib/deck/deck-trait-filter";
import type { DeckFormat } from "@/lib/deck/formats";
import type { Deck } from "@/lib/deck/types";
import { filterDecksByQuery, sortDecks } from "@/lib/deck/deck-listing";

const SKELETON_KEYS = ["sk-1", "sk-2", "sk-3", "sk-4"] as const;

export default function DecksPage() {
  const t = useTranslations("deck");
  const { status: sessionStatus, timedOut, retry: retrySession } = useBoundedSession();
  const { initializationStatus, retryInitialization } = useInitContext();
  const router = useRouter();
  const {
    decks,
    unlistedDeckCount,
    createDeck,
    loadDecks,
    isSyncing,
    loadError,
  } = useDeckStore();
  const deleteDeck = useDeckDeletion();
  const reportCreateFailure = useDeckCreateFailureReport();
  const [isLoading, setIsLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [newDeckFormat, setNewDeckFormat] = useState<DeckFormat>("commander");
  const [wizardOpen, setWizardOpen] = useState(false);
  // Shared with the header, so the empty library's "Import a decklist" runs
  // the header's import and opens the header's one import dialog.
  const [headerDeckActions, setHeaderDeckActions] = useState(
    IDLE_HEADER_DECK_ACTIONS
  );
  const importIntoNewDeck = useImportIntoNewDeck(
    headerDeckActions.isCreatingImportDeck,
    setHeaderDeckActions
  );
  const { viewMode, sort, chooseViewMode, chooseSort } =
    useDecksListingPreferences();
  const [folderFilter, setFolderFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [cardFilter, setCardFilter] = useState(NO_CARD_FILTER);
  const [traitFilter, setTraitFilter] = useState(NO_TRAIT_FILTER);
  const { search: cardSearch, refresh: refreshCardSearch } =
    useLibraryCardSearch(cardFilter);
  // A deck deleted elsewhere leaves the list and the card search's results, as after a delete here.
  const refreshLibrary = useCallback(async () => {
    refreshCardSearch();
    await loadDecks();
  }, [loadDecks, refreshCardSearch]);
  const duplicateDeck = useDeckDuplication({ onMissing: refreshLibrary });
  const deckList = Object.values(decks);
  // The store holds the whole library, so every filter and the sort read all of it.
  const sourceDecks = librarySourceDecks(deckList, cardSearch);
  const sortedDeckList = useMemo(() => {
    const folderFiltered =
      folderFilter === "all"
        ? sourceDecks
        : sourceDecks.filter((deck) => (deck.folderId ?? "") === folderFilter);
    return sortDecks(
      filterDecksByQuery(
        filterDecksByTraits(folderFiltered, traitFilter),
        query
      ),
      sort.key,
      sort.dir
    );
  }, [sourceDecks, folderFilter, traitFilter, query, sort]);
  // The precedence between the six screens lives in `deriveLibraryView`.
  const libraryView = deriveLibraryView({
    sessionStatus,
    sessionTimedOut: timedOut,
    isLoadingDecks: isLoading,
    loadError,
    decks: deckList,
    unlistedDeckCount,
    visibleDecks: sortedDeckList,
  });

  useEffect(() => {
    if (sessionStatus !== "authenticated") return;
    void loadDecks().finally(() => setIsLoading(false));
  }, [loadDecks, sessionStatus]);

  const handleDeleteDeck = useCallback(
    async (e: React.MouseEvent, id: string) => {
      e.preventDefault();
      e.stopPropagation();
      if (!confirm(t("home.deleteConfirm"))) {
        return;
      }

      setDeletingId(id);
      // A failed delete is told in a toast; the deck stays listed.
      if (await deleteDeck(id)) refreshCardSearch();
      setDeletingId(null);
    },
    [deleteDeck, refreshCardSearch, t]
  );

  const handleDuplicateDeck = useCallback(
    async (e: React.MouseEvent, id: string) => {
      e.preventDefault();
      e.stopPropagation();
      // The shown deck, which a card search may have found although the store lacks it.
      const shown = sortedDeckList.find((deck) => deck.id === id);
      if (!shown) return;
      setDuplicatingId(id);
      // On success the builder opens on the copy, so the spinner stays.
      if (!(await duplicateDeck(shown))) setDuplicatingId(null);
    },
    [duplicateDeck, sortedDeckList]
  );

  const handleNewDeck = useCallback(async () => {
    if (isCreating) {
      return;
    }

    setIsCreating(true);
    try {
      // Stored once, in the creator's locale; renaming stays the user's call.
      const name = t("home.newDeckName", {
        index: deckList.length + unlistedDeckCount + 1,
      });
      const id = await createDeck(name, { format: newDeckFormat });
      router.push(`/builder/${id}`);
    } catch (error) {
      reportCreateFailure("handleNewDeck", error);
      setIsCreating(false);
    }
  }, [
    createDeck,
    deckList.length,
    unlistedDeckCount,
    isCreating,
    newDeckFormat,
    router,
    t,
    reportCreateFailure,
  ]);

  const handleGuestDeckSaved = useCallback(() => {
    void loadDecks();
  }, [loadDecks]);

  const handleRetryLoad = useCallback(() => {
    setIsLoading(true);
    void loadDecks().finally(() => setIsLoading(false));
  }, [loadDecks]);

  const openWizard = useCallback(() => setWizardOpen(true), []);

  const hasDecksToSearch =
    libraryView.kind === "searchEmpty" || libraryView.kind === "ready";

  // The folder tabs sit above every screen that has a library to show, the
  // session timeout included, as they always did; the tools beside them open
  // under the row (`LibraryTool`). The key keeps the row, and the tool open in
  // it, from one screen to the next: a card filter that no deck matches shows
  // another screen, and must stay in reach to be taken back.
  const libraryControls = (
    <div
      key="library-controls"
      className="mb-6 flex flex-wrap items-center gap-x-1 gap-y-3 border-b border-[var(--line)] pb-3"
    >
      <DeckFolderControls
        decks={deckList}
        filterId={folderFilter}
        onFilterChange={setFolderFilter}
        onMoved={loadDecks}
      />
      {hasDecksToSearch && (
        <LibraryTool
          label={t("home.cardFilter.toggle")}
          icon={ListFilter}
          activeCount={
            traitConditionCount(traitFilter) +
            cardFilter.all.length +
            cardFilter.none.length
          }
        >
          <div className="flex flex-col gap-5">
            <DeckTraitFilterFields
              filter={traitFilter}
              onChange={setTraitFilter}
            />
            <DeckCardFilterFields
              filter={cardFilter}
              onChange={setCardFilter}
              search={cardSearch}
            />
          </div>
        </LibraryTool>
      )}
      {sortedDeckList.length > 1 && (
        <LibraryTool label={t("comparison.toggle")} icon={ArrowLeftRight}>
          <DeckComparisonPanel decks={sortedDeckList} />
        </LibraryTool>
      )}
    </div>
  );

  function librarySubtitle(): string {
    switch (libraryView.kind) {
      case "loading":
        return t("home.loading");
      case "loadFailed":
        return t("home.loadFailedSubtitle");
      // The timeout still reads as an empty library: pinned by the page's
      // tests, and the P1-20 follow-up owns the wording.
      case "sessionBlocked":
      case "empty":
        return t("home.empty");
      case "searchEmpty":
      case "ready":
        return t("home.deckCount", { count: libraryView.deckCount });
      default: {
        const unreachable: never = libraryView;
        return unreachable;
      }
    }
  }

  /** Names what the player can change to see decks again. */
  function searchEmptyMessage(): string {
    if (traitConditionCount(traitFilter) > 0)
      return t("home.traitFilter.searchEmpty");
    if (hasCardFilter(cardFilter)) return t("home.cardFilter.searchEmpty");
    return t("home.searchEmpty");
  }

  function renderLibraryBody(): ReactNode {
    switch (libraryView.kind) {
      case "loading":
        return (
          <div className={LIBRARY_GRID_CLASS}>
            {SKELETON_KEYS.map((key) => (
              <LibraryCardSkeleton key={key} />
            ))}
          </div>
        );
      case "sessionBlocked":
        return (
          <>
            <SessionTimeoutPanel onRetry={retrySession} />
            {libraryControls}
          </>
        );
      case "loadFailed":
        return <LoadFailedPanel onRetry={handleRetryLoad} />;
      case "empty":
        return (
          <>
            {libraryControls}
            <EmptyLibraryPanel
              onCreate={handleNewDeck}
              isCreating={isCreating}
              onImport={importIntoNewDeck}
              isImporting={headerDeckActions.isCreatingImportDeck}
              onOpenWizard={openWizard}
            />
          </>
        );
      case "searchEmpty":
        return (
          <>
            {libraryView.refreshFailed && (
              <DeckListRefreshNotice
                missingDeckCount={unlistedDeckCount}
                onRetry={handleRetryLoad}
              />
            )}
            {libraryControls}
            <p className="py-16 text-center text-sm text-[var(--text-secondary)]">
              {searchEmptyMessage()}
            </p>
          </>
        );
      case "ready":
        return (
          <>
            {libraryView.refreshFailed && (
              <DeckListRefreshNotice
                missingDeckCount={unlistedDeckCount}
                onRetry={handleRetryLoad}
              />
            )}
            <CommanderRulesNotice />
            {libraryControls}
            {renderDeckViews(libraryView.decks)}
          </>
        );
      default: {
        const unreachable: never = libraryView;
        return unreachable;
      }
    }
  }

  function renderDeckViews(visibleDecks: readonly Deck[]): ReactNode {
    if (viewMode === "list") {
      return (
        <DeckListTable
          decks={visibleDecks}
          deletingId={deletingId}
          duplicatingId={duplicatingId}
          onDelete={handleDeleteDeck}
          onDuplicate={handleDuplicateDeck}
        />
      );
    }
    return (
      <div className={LIBRARY_GRID_CLASS}>
        {visibleDecks.map((deck) => (
          <HomeDeckCard
            key={deck.id}
            deck={deck}
            onDelete={handleDeleteDeck}
            onDuplicate={handleDuplicateDeck}
            deletingId={deletingId}
            duplicatingId={duplicatingId}
          />
        ))}
        {/* The next deck's place in the grid, the size of a deck's art. */}
        <button
          type="button"
          onClick={handleNewDeck}
          disabled={isCreating}
          className="flex aspect-[11/8] items-center justify-center gap-2 rounded-[var(--lumen-radius-lg)] border border-dashed border-[var(--border)] text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isCreating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="h-4 w-4" aria-hidden="true" />
          )}
          {t("home.newDeck")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        deckActions={{
          state: headerDeckActions,
          onChange: setHeaderDeckActions,
        }}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-10 pb-20 sm:px-8">
        <div className="mb-5 flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
            <div className="flex items-baseline gap-3">
              <h1 className="text-[28px] leading-9 font-semibold tracking-tight text-[var(--text-primary)]">
                {t("home.title")}
              </h1>
              <p className="text-sm text-[var(--text-secondary)] tabular-nums">
                {librarySubtitle()}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <NewDeckFormatSelect
                value={newDeckFormat}
                onChange={setNewDeckFormat}
              />
              <DecksHomeActions
                onOpenWizard={openWizard}
                onNewDeck={handleNewDeck}
                disableNewDeck={isCreating || isSyncing}
                isCreating={isCreating}
              />
            </div>
          </div>
          {/* The search, the view and the sort belong to the two screens that have decks. */}
          {hasDecksToSearch && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
                <Input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("home.searchPlaceholder")}
                  aria-label={t("home.searchPlaceholder")}
                  className="h-10 w-full py-0 pl-10 [@media(pointer:coarse)]:h-11"
                />
              </div>
              <DecksHomeControls
                viewMode={viewMode}
                sort={sort}
                onSetViewMode={chooseViewMode}
                onSetSort={chooseSort}
              />
            </div>
          )}
        </div>

        <GuestDeckClaimOffer
          placement="inline"
          onSaved={handleGuestDeckSaved}
        />

        {libraryView.kind !== "sessionBlocked" &&
          initializationStatus === "error" && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-[var(--lumen-radius-lg)] border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--text-primary)]">
              <p>{t("home.profileLoadFailed")}</p>
              <button
                type="button"
                onClick={retryInitialization}
                className="shrink-0 rounded-[var(--radius-control)] border border-[var(--line)] px-3 py-2"
              >
                {t("home.retry")}
              </button>
            </div>
          )}

        {renderLibraryBody()}
      </main>

      <Footer />

      <DeckWizardSlot
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onComplete={(id) => {
          setWizardOpen(false);
          router.push(`/builder/${id}`);
        }}
      />
    </div>
  );
}

/**
 * The session request timed out: nothing is listed until it is asked again.
 * An alert, so a screen reader announces it as it appears (WCAG 4.1.3).
 */
function SessionTimeoutPanel({ onRetry }: { readonly onRetry: () => void }) {
  const t = useTranslations("deck");
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center py-24 text-center"
    >
      <AlertTriangle className="mb-4 h-12 w-12 text-red-400 opacity-80" />
      <h2 className="mb-2 text-lg font-semibold text-[var(--text-primary)]">
        {t("home.sessionTimeoutTitle")}
      </h2>
      <p className="mb-6 max-w-md text-sm text-[var(--text-secondary)]">
        {t("home.sessionTimeoutDescription")}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="flex items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-hover)]"
      >
        <RefreshCw className="h-4 w-4" />
        {t("home.retry")}
      </button>
    </div>
  );
}

/**
 * The listing failed with no deck to fall back on. A failed listing must not
 * read as an empty account, so the failure is told with a reload. The raw
 * error is diagnostic English text: the store logs it, and the player reads
 * only the translated message (I-04). The panel is an alert, announced as it
 * appears, as the refresh notice over cached decks is (WCAG 4.1.3).
 */
function LoadFailedPanel({ onRetry }: { readonly onRetry: () => void }) {
  const t = useTranslations("deck");
  return (
    <motion.div
      role="alert"
      className="flex flex-col items-center justify-center py-24 text-center"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <AlertTriangle className="mb-4 h-12 w-12 text-red-400 opacity-80" />
      <h2 className="mb-2 text-lg font-semibold text-[var(--text-primary)]">
        {t("home.loadFailedTitle")}
      </h2>
      <p className="mb-6 max-w-md text-sm text-[var(--text-secondary)]">
        {t("home.loadFailedDescription")}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="flex items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--on-accent)] shadow-[var(--lumen-shadow-sm)] transition-colors hover:bg-[var(--accent-hover)]"
      >
        <RefreshCw className="h-4 w-4" />
        {t("home.retry")}
      </button>
    </motion.div>
  );
}
