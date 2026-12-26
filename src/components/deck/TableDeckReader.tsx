"use client";
/**
 * A deck read at the table: its name, its commanders, its main deck under a
 * search box, and each card whole on a press (I-50 requirement 6.1).
 *
 * Deck building (ui), shared by the table view of the live site
 * (`TableDeckView`) and by the deck saved on a device
 * (`offline/OfflineDeckView`, I-19). It fetches nothing and loads no other
 * code, so it also works without a connection. Nothing here edits a deck.
 *
 * @module components/deck/TableDeckReader
 */
import { useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { TableCommandCard, TableDeck } from "@/lib/deck/table-deck";
import {
  cardsInReadingOrder,
  searchTableGroups,
  type TableCard,
} from "@/lib/deck/table-deck-groups";
import { TableCardDialog, type CardDialogSlots } from "./TableCardDialog";
import { SearchableDeck, type ShowsCard } from "./TableSearchableDeck";
import { WholeCard } from "./WholeCard";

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
            <WholeCard name={card.name} imageUri={card.imageUri} loadsFirst />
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

interface TableDeckReaderProps extends CardDialogSlots {
  readonly deck: TableDeck;
  /** Cards listed by `children`, read after the main deck. */
  readonly otherCards?: readonly TableCard[];
  /** Called when a card opens, gives way to another, or closes. */
  readonly onCardChange?: () => void;
  /** What stands between the deck's name and its cards. */
  readonly notice?: ReactNode;
  /** What follows the main deck; it opens a card whole with `onShow`. */
  readonly children?: (shows: ShowsCard) => ReactNode;
}

const NO_CARDS: readonly TableCard[] = [];

/**
 * The deck and the card shown whole.
 *
 * @param props - the deck as `tableDeckOf` builds it, and what a caller adds
 */
export function TableDeckReader({
  deck,
  otherCards = NO_CARDS,
  onCardChange,
  notice,
  children,
  ...slots
}: TableDeckReaderProps) {
  const t = useTranslations();
  const [shownCard, setShownCard] = useState<TableCard | null>(null);
  const [query, setQuery] = useState("");
  const { name, cardCount, commandZone, groups } = deck;
  const found = useMemo(
    () => searchTableGroups(groups, query),
    [groups, query]
  );
  const cards = useMemo(
    () => [...cardsInReadingOrder(commandZone, found), ...otherCards],
    [commandZone, found, otherCards]
  );

  function show(card: TableCard | null) {
    onCardChange?.();
    setShownCard(card);
  }

  return (
    <>
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-balance break-words text-[var(--text-primary)]">
        {name}
      </h1>
      <p className="mt-1.5 text-[0.8125rem] text-[var(--text-secondary)] tabular-nums">
        {t("deck.share.cardCountLabel", { count: cardCount })}
      </p>
      {notice}
      <CommandZone cards={commandZone} onShow={show} />
      {groups.length > 0 ? (
        <SearchableDeck
          groups={found}
          query={query}
          onQueryChange={setQuery}
          onShow={show}
        />
      ) : (
        <p className="mt-6 text-[var(--text-secondary)]">
          {t("builder.noCardsYet")}
        </p>
      )}
      {children?.({ onShow: show })}
      <TableCardDialog
        card={shownCard}
        cards={cards}
        onStep={show}
        onClose={() => show(null)}
        {...slots}
      />
    </>
  );
}
