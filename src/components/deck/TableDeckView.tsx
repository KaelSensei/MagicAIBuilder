"use client";
/**
 * The table view of a deck (`/deck/[id]/table`, `/share/[token]/table`): the
 * list a player keeps open beside a webcam game (I-50 requirement 6.1).
 *
 * Deck building (ui), shared by the public deck and the share link. The
 * commanders stay on top while the search narrows the main deck, and a chosen
 * card opens whole. Nothing here edits a deck.
 *
 * @module components/deck/TableDeckView
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import type { TableCommandCard, TableDeck } from "@/lib/deck/table-deck";
import {
  searchTableGroups,
  type TableCard,
  type TableGroup,
} from "@/lib/deck/table-deck-groups";
import { DECK_PAGE_CLASS, LIST_COLUMNS_CLASS } from "./deck-showcase-layout";
import { TableCardDialog } from "./TableCardDialog";
import { WholeCard } from "./WholeCard";

/** A control's height on a touch screen (I-117 requirement 6.1). */
const TOUCH_HEIGHT = "[@media(pointer:coarse)]:min-h-11";

interface ShowsCard {
  /** Opens a card whole. */
  readonly onShow: (card: TableCard) => void;
}

/** The way back to the deck's page, and the page's status. */
function TableTopBar({ deckHref }: { readonly deckHref: string }) {
  const t = useTranslations("deck");
  return (
    <div className="flex min-h-16 items-center justify-between gap-4 border-b border-[var(--line)] px-4 text-[0.8125rem] text-[var(--text-secondary)] safe-pt-0 md:px-6">
      <Link
        href={deckHref}
        className={cn(
          "inline-flex min-h-6 items-center gap-1.5 transition-colors hover:text-[var(--text-primary)]",
          TOUCH_HEIGHT
        )}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("tableView.back")}
      </Link>
      <span>{t("share.readOnly")}</span>
    </div>
  );
}

/** The commander, its partner and the companion, each whole and under its role. */
function CommandZone({
  cards,
  onShow,
}: ShowsCard & { readonly cards: readonly TableCommandCard[] }) {
  const t = useTranslations("builder");
  if (cards.length === 0) return null;

  return (
    <ul className="mt-6 flex flex-wrap gap-4">
      {cards.map(({ slot, card }) => (
        <li key={card.id} className="w-36 sm:w-44">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => onShow(card)}
            className="block w-full rounded-[var(--radius-card)] text-left"
          >
            <WholeCard name={card.name} imageUri={card.imageUri} />
          </button>
          <p className="pt-1.5 text-[0.8125rem] text-[var(--text-secondary)]">
            {/* CR 702.124a: a partner is a commander too. */}
            {t(`categories.${slot === "partner" ? "commander" : slot}`)}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** One category of the main deck: its count, then a line per card. */
function CardLines({
  group,
  onShow,
}: ShowsCard & { readonly group: TableGroup }) {
  const t = useTranslations("builder");

  return (
    <section className="mb-8 break-inside-avoid-column">
      <h2 className="flex items-baseline justify-between border-b border-[var(--line)] pb-1.5 text-[0.9375rem] font-medium text-[var(--text-primary)]">
        {t(`categories.${group.id}`)}{" "}
        <span className="font-normal text-[var(--text-secondary)] tabular-nums">
          {group.count}
        </span>
      </h2>
      <ul className="pt-1">
        {group.cards.map((card) => (
          <li key={card.id}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => onShow(card)}
              className={cn(
                "flex min-h-8 w-full scroll-mt-32 items-center gap-2 text-left text-[0.9375rem] text-[var(--text-primary)] underline-offset-4 hover:underline",
                TOUCH_HEIGHT
              )}
            >
              {card.quantity > 1 ? (
                <>
                  <span className="shrink-0 text-[var(--text-secondary)] tabular-nums">
                    {card.quantity}
                  </span>{" "}
                </>
              ) : null}
              <span className="min-w-0 break-words">{card.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The main deck under its search box. The box stays at the top of the screen,
 * and what it found is announced to a screen reader.
 */
function SearchableDeck({
  groups,
  onShow,
}: ShowsCard & { readonly groups: readonly TableGroup[] }) {
  const t = useTranslations("deck.tableView");
  const [query, setQuery] = useState("");
  const wanted = query.trim();
  const shown = useMemo(
    () => searchTableGroups(groups, wanted),
    [groups, wanted]
  );
  const found = shown.reduce((sum, group) => sum + group.count, 0);

  let result = "";
  if (wanted) {
    result =
      found > 0
        ? t("found", { count: found })
        : t("noMatch", { query: wanted });
  }

  return (
    <>
      <div className="sticky top-0 z-10 mt-6 bg-[var(--background)] pb-3 safe-pt-3">
        {/* 16 px on a touch screen: iOS zooms the page into a smaller field. */}
        <Input
          type="search"
          aria-label={t("search")}
          placeholder={t("search")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={cn(
            "w-full sm:max-w-sm [@media(pointer:coarse)]:text-base",
            TOUCH_HEIGHT
          )}
        />
        <output className="block min-h-6 pt-1.5 text-[0.8125rem] break-words text-[var(--text-secondary)]">
          {result}
        </output>
      </div>
      <div className={LIST_COLUMNS_CLASS}>
        {shown.map((group) => (
          <CardLines key={group.id} group={group} onShow={onShow} />
        ))}
      </div>
    </>
  );
}

interface TableDeckViewProps {
  readonly deck: TableDeck;
  /** The page this view belongs to, without its locale. */
  readonly deckHref: string;
}

/**
 * The table view's content.
 *
 * @param props - the deck as `tableDeckOf` builds it, and the way back
 */
export function TableDeckView({ deck, deckHref }: TableDeckViewProps) {
  const t = useTranslations();
  const [shownCard, setShownCard] = useState<TableCard | null>(null);
  const { name, cardCount, commandZone, groups } = deck;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)]">
      <TableTopBar deckHref={deckHref} />
      <main className={DECK_PAGE_CLASS}>
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-balance break-words text-[var(--text-primary)]">
          {name}
        </h1>
        <p className="mt-1.5 text-[0.8125rem] text-[var(--text-secondary)] tabular-nums">
          {t("deck.share.cardCountLabel", { count: cardCount })}
        </p>
        <CommandZone cards={commandZone} onShow={setShownCard} />
        {groups.length > 0 ? (
          <SearchableDeck groups={groups} onShow={setShownCard} />
        ) : (
          <p className="mt-6 text-[var(--text-secondary)]">
            {t("builder.noCardsYet")}
          </p>
        )}
      </main>
      <TableCardDialog card={shownCard} onClose={() => setShownCard(null)} />
    </div>
  );
}
