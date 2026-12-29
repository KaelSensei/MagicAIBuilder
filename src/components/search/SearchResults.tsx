"use client";
/**
 * The search panel's result list, as a grid or a list, with its count and its empty states.
 *
 * Card catalog context, search panel. The builder page feeds it from `useCardSearchResults`;
 * with "Collection only" on, `CollectionOnlyCoverageNote` says how much of the search was checked.
 * Every state keeps the same status region mounted, so a screen reader announces the search as it
 * moves from "Searching…" to its count, its empty message or the reason nothing was searched; the
 * error is an alert of its own (`search-results-view.ts` says why).
 *
 * @module components/search/SearchResults
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Package } from "lucide-react";
import { CardGrid } from "@/components/card/CardGrid";
import { CardSearchListItem } from "@/components/card/CardSearchListItem";
import type { SearchPress } from "@/components/card/search-press";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { useDeckStore } from "@/lib/deck/store";
import { countCopiesByZone } from "@/lib/deck/zone-source";
import type { DeckZone } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { CollectionOnlyState } from "@/hooks/useCardSearchResults";
import { CollectionOnlyCoverageNote } from "./CollectionOnlyNotice";
import {
  EmptySearchResult,
  type EmptySearchNextStep,
} from "./EmptySearchResult";
import {
  searchResultsView,
  type SearchChoice,
  type SearchResultsPhase,
} from "./search-results-view";
import { searchFailureMessageKey } from "./search-failure";
import { SearchResultsHelp } from "./SearchResultsHelp";
import { SearchViewModeToggle } from "./SearchViewModeToggle";

/** The cards listed, and what the player can do with one. */
interface ResultCardsProps {
  readonly cards: readonly ScryfallCard[];
  readonly onCardClick?: (card: ScryfallCard) => void;
  /** What `onCardClick` does, which each card says; the printings by default. */
  readonly press?: SearchPress;
  readonly draggable?: boolean;
  readonly onAddToMaybeboard?: (card: ScryfallCard) => void;
  /** Adds the card; resolves `false` when the deck refused it. */
  readonly onAddToZone?: (
    card: ScryfallCard,
    zone: DeckZone
  ) => Promise<boolean>;
}

interface SearchResultsProps extends ResultCardsProps {
  readonly isLoading: boolean;
  readonly error: Error | null;
  readonly totalCards?: number;
  /** Set while "Collection only" filters `cards`; changes the count and the empty states. */
  readonly collectionOnly?: CollectionOnlyState;
  /** The Scryfall query that produced an empty list, shown so the player can edit it. */
  readonly executedQuery?: string;
  /**
   * What an empty result offers next: "Clear filters", the syntax hint, or nothing. The page
   * decides, since only it knows which filters its query reads.
   */
  readonly nextStep: EmptySearchNextStep;
  /**
   * The choice the tab waits for because it sent no search, such as a set on By Set; `null` once
   * it sent one. Required: only the page knows whether an empty list means "nothing searched".
   */
  readonly waitingFor: SearchChoice | null;
}

/** The box around the status line: centred for a message, a header row above a list. */
const FRAME_CLASS: Readonly<Record<SearchResultsPhase, string>> = {
  searching:
    "flex items-center justify-center h-40 text-[var(--text-secondary)]",
  failed: "flex flex-col items-center justify-center h-40 text-[var(--tone-danger)] gap-2",
  blocked:
    "flex h-40 flex-col items-center justify-center gap-2 px-6 text-center text-sm text-[var(--text-secondary)]",
  idle: "flex flex-col items-center justify-center min-h-40 px-6 py-4 text-center text-[var(--text-secondary)] text-sm",
  empty:
    "flex flex-col items-center justify-center min-h-40 py-4 text-[var(--text-secondary)] text-sm",
  listed: "flex items-center justify-between px-3 py-1.5",
};

/** How the status line reads in each layout; an empty one is kept for screen readers only. */
const STATUS_CLASS: Readonly<Record<SearchResultsPhase, string | undefined>> = {
  searching: undefined,
  failed: undefined,
  blocked: "block",
  idle: "block",
  empty: "block px-4 text-center",
  listed: "text-xs text-[var(--text-secondary)]",
};

function PhaseIcon({ phase }: { readonly phase: SearchResultsPhase }) {
  switch (phase) {
    case "searching":
      return <Loader2 className="w-5 h-5 animate-spin mr-2" />;
    case "failed":
      return <StatusIcon status="error" className="h-5 w-5" />;
    case "blocked":
      return <Package className="h-5 w-5" aria-hidden="true" />;
    case "idle":
    case "empty":
    case "listed":
      return null;
    default: {
      const unhandled: never = phase;
      return unhandled;
    }
  }
}

/**
 * Shows, in this order of precedence: a spinner while loading, why the search failed in the
 * player's words (`search-failure.ts`; never the thrown message), a "Collection only"
 * notice when there was no collection to filter by, what to choose when the tab sent no search,
 * an empty state, or the cards with their count.
 * The status line between them is one `<output>` that every state keeps mounted.
 */
export function SearchResults({
  cards,
  isLoading,
  error,
  totalCards,
  collectionOnly,
  executedQuery,
  nextStep,
  waitingFor,
  ...cardActions
}: SearchResultsProps) {
  const t = useTranslations("search");
  const { phase, status } = searchResultsView({
    isLoading,
    error,
    cardCount: cards.length,
    totalCards,
    collectionOnly,
    waitingFor,
  });
  const statusText = status ? t(status.key, status.values) : "";
  const coverageNote = collectionOnly?.kind === "scanned" && (
    <CollectionOnlyCoverageNote
      scannedCards={collectionOnly.scannedCards}
      totalMatches={collectionOnly.totalMatches}
      complete={collectionOnly.complete}
    />
  );

  return (
    <div className="flex flex-col">
      <div className={FRAME_CLASS[phase]}>
        <PhaseIcon phase={phase} />
        <output
          aria-live="polite"
          aria-atomic="true"
          className={statusText ? STATUS_CLASS[phase] : "sr-only"}
        >
          {statusText}
        </output>
        {phase === "failed" && error ? (
          <p role="alert" className="text-sm">
            {t(searchFailureMessageKey(error))}
          </p>
        ) : null}
        {phase === "empty" ? (
          <EmptySearchResult executedQuery={executedQuery} nextStep={nextStep}>
            {coverageNote}
          </EmptySearchResult>
        ) : null}
        {phase === "listed" ? (
          <>
            <SearchResultsHelp press={cardActions.press} />
            <SearchViewModeToggle />
          </>
        ) : null}
      </div>
      {phase === "listed" ? (
        <>
          {coverageNote}
          <ResultCards cards={cards} {...cardActions} />
        </>
      ) : null}
    </div>
  );
}

/** The cards, as a grid or as rows, each marked with its copies in the active deck. */
function ResultCards({
  cards,
  onCardClick,
  press,
  onAddToMaybeboard,
  onAddToZone,
  draggable = false,
}: ResultCardsProps) {
  const viewMode = useDeckStore((s) => s.searchViewMode);
  const activeDeck = useDeckStore((s) =>
    s.activeDeckId ? s.decks[s.activeDeckId] : null
  );
  const maybeboardNames = new Set(
    activeDeck?.maybeboard.map((c) => c.name) ?? []
  );
  const zoneCounts = useMemo(() => countCopiesByZone(activeDeck), [activeDeck]);

  if (viewMode === "grid") {
    return (
      <CardGrid
        cards={cards}
        onCardClick={onCardClick}
        press={press}
        onAddToMaybeboard={onAddToMaybeboard}
        onAddToZone={onAddToZone}
        zoneCounts={zoneCounts}
        maybeboardNames={maybeboardNames}
        draggable={draggable}
      />
    );
  }
  return (
    <div className="px-1 py-1">
      {cards.map((card) => (
        <CardSearchListItem
          key={card.id}
          card={card}
          onClick={onCardClick}
          press={press}
          onAddToMaybeboard={onAddToMaybeboard}
          onAddToZone={onAddToZone}
          zoneCounts={zoneCounts}
          isInMaybeboard={maybeboardNames.has(card.name)}
          draggable={draggable}
        />
      ))}
    </div>
  );
}
