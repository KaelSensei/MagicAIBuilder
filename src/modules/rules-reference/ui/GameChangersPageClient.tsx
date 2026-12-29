"use client";
/**
 * The Game Changers and Commander banlist page: two Scryfall lists behind tabs,
 * searched in the browser, the Game Changers grouped by Wizards' category on a
 * single page and the banlist paged, with a zoom and a printing selector.
 *
 * Rules reference context, `ui/`. A container: it owns the active list, the
 * zoomed card and the card whose printings are open, and composes
 * `useReferenceLists` (the two lists), `usePagedFilteredList` (search, page
 * slice and the `?page=N` URL sync), `useAddToOpenDeck` (the zoom's add to the
 * deck open in this session), `ReferenceListTabs`, `PagedCardList`,
 * `CardZoomModal` and the catalog's `PrintingSelectorModal`.
 *
 * @module rules-reference/ui/GameChangersPageClient
 */
import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  type GameChangerCatalogue,
  groupGameChangers,
} from "@/modules/rules-reference/domain/game-changer-groups";
import { useAddToOpenDeck } from "@/modules/rules-reference/client/useAddToOpenDeck";
import {
  type PagedFilteredList,
  usePagedFilteredList,
} from "@/modules/rules-reference/client/usePagedFilteredList";
import {
  type ReferenceList,
  useReferenceLists,
} from "@/modules/rules-reference/client/useReferenceLists";
import { CardZoomModal } from "@/modules/rules-reference/ui/CardZoomModal";
import { PagedCardList } from "@/modules/rules-reference/ui/PagedCardList";
import { ReferenceListTabs } from "@/modules/rules-reference/ui/ReferenceListTabs";
import { PrintingSelectorModal } from "@/components/card/PrintingSelectorModal";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** Cards per page of the banlist; the Game Changers tab has a single page. */
const PAGE_SIZE = 25;

/** The page's column: the width of the other rules pages, its sections stacked. */
const PAGE_CLASS =
  "flex-1 w-full max-w-7xl mx-auto px-4 pt-10 pb-20 sm:px-8 flex flex-col gap-6";

const oracleName = (card: ScryfallCard) => card.name;

/**
 * Whether a card answers the typed search: by its oracle name or by the displayed (printed) one,
 * since a viewer reading a French list types the French name they see on screen.
 * `query` is already trimmed and lower-cased.
 */
function cardMatchesSearch(card: ScryfallCard, query: string): boolean {
  if (card.name.toLowerCase().includes(query)) return true;
  const printed = card.printed_name ?? card.card_faces?.[0]?.printed_name;
  return printed?.toLowerCase().includes(query) ?? false;
}

/** A card's printings, to look at: choosing one changes nothing here, so it only closes the list. */
function PrintingsToSee({
  card,
  onClose,
}: {
  readonly card: ScryfallCard;
  readonly onClose: () => void;
}) {
  return (
    <PrintingSelectorModal
      card={card}
      isForDeck={false}
      onSelect={onClose}
      onClose={onClose}
    />
  );
}

/**
 * The Game Changers grouped by category when `grouped`, and the cards the zoom walks: the groups'
 * cards in the order they are drawn, or the banlist's page.
 */
function useCardsOnScreen(
  grouped: boolean,
  { categories }: GameChangerCatalogue,
  { filtered, pageSlice }: PagedFilteredList<ScryfallCard>
) {
  const groups = useMemo(
    () =>
      grouped ? groupGameChangers(filtered, oracleName, categories) : undefined,
    [grouped, filtered, categories]
  );
  const zoomCards = useMemo(
    () => groups?.flatMap((group) => group.cards) ?? pageSlice,
    [groups, pageSlice]
  );
  return { groups, zoomCards };
}

/** The page's input. */
export interface GameChangersPageClientProps {
  /** Wizards' categories and their announcement, read on the server. */
  readonly catalogue: GameChangerCatalogue;
  /**
   * The Game Changers read on the server, so the page arrives with its cards;
   * `null` or absent when it could not read them, and the browser loads them.
   */
  readonly served?: readonly ScryfallCard[] | null;
}

/**
 * The Game Changers and banlist page, rendered by `app/[locale]/rules/game-changers`.
 *
 * Both lists come from Scryfall through the format-rules hooks, and the page number from the URL.
 * The categories and their announcement come from the server page as a prop, so their list stays out of the browser
 * chunk the builder shares with this page.
 */
export function GameChangersPageClient({
  catalogue,
  served = null,
}: GameChangersPageClientProps) {
  const t = useTranslations("rules");

  const [activeList, setActiveList] = useState<ReferenceList>("game-changers");
  const [zoomedCard, setZoomedCard] = useState<ScryfallCard | null>(null);
  const [printingsCard, setPrintingsCard] = useState<ScryfallCard | null>(null);

  const lists = useReferenceLists(activeList, served);
  const { cards, isLoading, isError } = lists;
  const isGameChangers = activeList === "game-changers";
  const paged = usePagedFilteredList({
    items: cards,
    matches: cardMatchesSearch,
    pageSize: isGameChangers ? Math.max(1, cards.length) : PAGE_SIZE,
    isLoading,
    isError,
  });
  const onScreen = useCardsOnScreen(isGameChangers, catalogue, paged);
  const { goToPage } = paged;
  // A tile pressed before the whole list arrived opened the served card: the
  // zoom moves to the whole one when it comes.
  const zoomed = cards.find((card) => card.id === zoomedCard?.id) ?? zoomedCard;
  const openDeck = useAddToOpenDeck(zoomed);

  // Another list starts over from page 1.
  const selectList = useCallback(
    (next: ReferenceList) => {
      if (next === activeList) return;
      setActiveList(next);
      goToPage(1);
    },
    [activeList, goToPage]
  );

  // The printings open in place of the zoom, never on top of it.
  const handleOpenPrintings = useCallback(() => {
    if (zoomedCard) {
      setPrintingsCard(zoomedCard);
      setZoomedCard(null);
    }
  }, [zoomedCard]);

  return (
    <main id="main-content" className={PAGE_CLASS}>
      {zoomed && (
        <CardZoomModal
          card={zoomed}
          cards={onScreen.zoomCards}
          onClose={() => setZoomedCard(null)}
          onNavigate={setZoomedCard}
          onOpenPrintings={handleOpenPrintings}
          openDeck={lists.areCardsWhole ? openDeck : undefined}
        />
      )}

      {printingsCard && (
        <PrintingsToSee
          card={printingsCard}
          onClose={() => setPrintingsCard(null)}
        />
      )}

      <div ref={paged.topRef}>
        <h1 className="text-[28px] leading-9 font-semibold tracking-tight text-[var(--text-primary)]">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-[64ch] text-[0.9375rem] leading-6 text-[var(--text-secondary)]">
          {t("subtitle")}
        </p>
      </div>

      <ReferenceListTabs
        activeList={activeList}
        onSelect={selectList}
        gameChangersCount={lists.gameChangersCount}
        banlistCount={lists.banlistCount}
      />

      <PagedCardList
        paged={paged}
        isLoading={isLoading}
        isError={isError}
        onClickZoom={setZoomedCard}
        groups={onScreen.groups}
        source={catalogue.source}
      />
    </main>
  );
}
