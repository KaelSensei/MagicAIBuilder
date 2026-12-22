"use client";
/**
 * The table view of a deck (`/deck/[id]/table`, `/share/[token]/table`): the
 * list a player keeps open beside a webcam game (I-50 requirement 6.1).
 *
 * Deck building (ui), shared by the public deck and the share link. The
 * commanders stay on top while the search narrows the main deck, and a chosen
 * card opens whole. From there the reader steps through the cards on screen
 * (I-93). Nothing here edits a deck.
 *
 * @module components/deck/TableDeckView
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import type { TableCommandCard, TableDeck } from "@/lib/deck/table-deck";
import {
  cardsInReadingOrder,
  searchTableGroups,
  type TableCard,
} from "@/lib/deck/table-deck-groups";
import { DECK_PAGE_CLASS } from "./deck-showcase-layout";
import { TableCardDialog } from "./TableCardDialog";
import {
  SearchableDeck,
  TOUCH_HEIGHT,
  type ShowsCard,
} from "./TableSearchableDeck";
import { WholeCard } from "./WholeCard";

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
  const [query, setQuery] = useState("");
  const { name, cardCount, commandZone, groups } = deck;
  const found = useMemo(
    () => searchTableGroups(groups, query),
    [groups, query]
  );
  const cards = useMemo(
    () => cardsInReadingOrder(commandZone, found),
    [commandZone, found]
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)]">
      <TableTopBar deckHref={deckHref} />
      <main id="main-content" className={DECK_PAGE_CLASS}>
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-balance break-words text-[var(--text-primary)]">
          {name}
        </h1>
        <p className="mt-1.5 text-[0.8125rem] text-[var(--text-secondary)] tabular-nums">
          {t("deck.share.cardCountLabel", { count: cardCount })}
        </p>
        <CommandZone cards={commandZone} onShow={setShownCard} />
        {groups.length > 0 ? (
          <SearchableDeck
            groups={found}
            query={query}
            onQueryChange={setQuery}
            onShow={setShownCard}
          />
        ) : (
          <p className="mt-6 text-[var(--text-secondary)]">
            {t("builder.noCardsYet")}
          </p>
        )}
      </main>
      <TableCardDialog
        card={shownCard}
        cards={cards}
        onStep={setShownCard}
        onClose={() => setShownCard(null)}
      />
    </div>
  );
}
