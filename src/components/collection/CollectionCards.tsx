"use client";
/**
 * The collection page's cards: how many the view shows, one page of them, and
 * the way to the other pages.
 *
 * Collection context, page UI. A collection holds up to 20,000 rows
 * (`MAX_COLLECTION_ROWS`), far more than a browser can draw at once, so only
 * one page of them is on screen. The figures above and the exports read the
 * whole collection.
 *
 * @module components/collection/CollectionCards
 */
import { useRef, useState, type Ref } from "react";
import { flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { Package } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cardSurfaceClassName } from "@/components/ui/Card";
import { cn } from "@/components/ui/utils";
import { useCollectionArrangement } from "@/hooks/useCollectionArrangement";
import type { CollectionViewChoices } from "@/hooks/useCollectionView";
import {
  collectionPage,
  type CollectionPage,
  type CollectionSortKey,
} from "@/lib/collection/collection-view";
import type { CollectionCard } from "@/lib/collection/types";
import { imageLoadingAt, type FirstScreen } from "@/lib/ui/first-screen-images";
import { CollectionGridCard } from "./CollectionGridCard";
import { CollectionListRow } from "./CollectionListRow";
import { CollectionPager } from "./CollectionPager";
import type { CollectionRowActions } from "./collection-row-props";

interface CollectionCardsProps extends CollectionRowActions {
  /** Every owned row; the same list until one of them changes. */
  readonly rows: readonly CollectionCard[];
  readonly choices: CollectionViewChoices;
}

/** The rows of the chosen view, page by page. A new view opens on its first page. */
export function CollectionCards({
  rows,
  choices,
  ...actions
}: CollectionCardsProps) {
  const { view, layout, showEveryCard } = choices;
  const shown = useCollectionArrangement(rows, view);
  const [place, setPlace] = useState({ view, number: 1 });
  const page = collectionPage(shown, place.view === view ? place.number : 1);
  const countLine = useRef<HTMLOutputElement>(null);

  const turnTo = (number: number) => setPlace({ view, number });
  /** From below the cards: the reader goes back up to the first of the new ones. */
  const turnFromBelow = (number: number) => {
    flushSync(() => turnTo(number));
    countLine.current?.focus();
  };
  const Rows = layout === "grid" ? CardGrid : CardList;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <CountLine page={page} ref={countLine} />
        {page.count > 1 && (
          <CollectionPager
            number={page.number}
            count={page.count}
            onTurn={turnTo}
          />
        )}
      </div>
      {page.total === 0 ? (
        <NoMatch onShowEveryCard={showEveryCard} />
      ) : (
        <Rows rows={page.rows} orderedBy={view.sort.key} {...actions} />
      )}
      {page.count > 1 && (
        <div className="mt-4 flex justify-end">
          <CollectionPager
            number={page.number}
            count={page.count}
            onTurn={turnFromBelow}
          />
        </div>
      )}
    </>
  );
}

/** "250 cards", or "Cards 1 to 120 of 250". Told to a screen reader when it changes. */
function CountLine({
  page,
  ref,
}: {
  readonly page: CollectionPage;
  readonly ref: Ref<HTMLOutputElement>;
}) {
  const t = useTranslations("collection.pages");
  const { first, last, total } = page;
  return (
    <output
      ref={ref}
      tabIndex={-1}
      className="text-sm text-[var(--text-secondary)] tabular-nums"
    >
      {page.count === 1
        ? t("total", { count: total })
        : t("range", { first, last, total })}
    </output>
  );
}

function NoMatch({
  onShowEveryCard,
}: {
  readonly onShowEveryCard: () => void;
}) {
  const t = useTranslations("collection");
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-[var(--text-secondary)]">
      <Package className="h-10 w-10" aria-hidden="true" />
      <p className="text-sm">{t("empty.noMatch")}</p>
      <Button variant="secondary" onClick={onShowEveryCard}>
        {t("empty.showAll")}
      </Button>
    </div>
  );
}

interface CardRowsProps extends CollectionRowActions {
  readonly rows: readonly CollectionCard[];
  readonly orderedBy: CollectionSortKey;
}

/** The grid below: two columns on a phone, whose screen ends in the first row, and eight at most. */
const GRID_FIRST_SCREEN: FirstScreen = { onAPhone: 2, inTheWidestRow: 8 };

function CardGrid({ rows, ...row }: CardRowsProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3">
      {rows.map((card, index) => (
        <CollectionGridCard
          key={card.id}
          card={card}
          imageLoading={imageLoadingAt(index, GRID_FIRST_SCREEN)}
          {...row}
        />
      ))}
    </div>
  );
}

function CardList({ rows, ...row }: CardRowsProps) {
  const t = useTranslations("collection");
  return (
    <div className={cn(cardSurfaceClassName, "overflow-x-auto")}>
      <div className="space-y-1 sm:min-w-[40rem]">
        <div className="hidden grid-cols-[1fr_120px_80px_80px_100px_40px] [@media(pointer:coarse)]:grid-cols-[1fr_144px_48px_56px_96px_44px] gap-2 sm:grid border-b border-[var(--line)] px-3 py-2 text-xs text-[var(--text-secondary)]">
          <span>{t("listHeaders.card")}</span>
          <span>{t("listHeaders.qty")}</span>
          <span>{t("listHeaders.foil")}</span>
          <span>{t("listHeaders.condition")}</span>
          <span>{t("listHeaders.value")}</span>
          <span />
        </div>
        {rows.map((card) => (
          <CollectionListRow key={card.id} card={card} {...row} />
        ))}
      </div>
    </div>
  );
}
