"use client";
/**
 * The main deck of the table view, by category, under its search box (I-50
 * requirement 6.1).
 *
 * Deck building (ui), used by `TableDeckView`, which owns the search and the card
 * shown whole.
 *
 * @module components/deck/TableSearchableDeck
 */
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/Input";
import { cn } from "@/components/ui/utils";
import type { TableCard, TableGroup } from "@/lib/deck/table-deck-groups";
import { LIST_COLUMNS_CLASS } from "./deck-showcase-layout";

/** A control's height on a touch screen (I-117 requirement 6.1). */
export const TOUCH_HEIGHT = "[@media(pointer:coarse)]:min-h-11";

/** A part of the table view whose cards open whole. */
export interface ShowsCard {
  /** Opens a card whole. */
  readonly onShow: (card: TableCard) => void;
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

interface SearchableDeckProps extends ShowsCard {
  /** The groups the search kept. */
  readonly groups: readonly TableGroup[];
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
}

/**
 * The main deck under its search box. The box stays at the top of the screen,
 * and what it found is announced to a screen reader.
 */
export function SearchableDeck({
  groups,
  query,
  onQueryChange,
  onShow,
}: SearchableDeckProps) {
  const t = useTranslations("deck.tableView");
  const wanted = query.trim();
  const found = groups.reduce((sum, group) => sum + group.count, 0);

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
          onChange={(event) => onQueryChange(event.target.value)}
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
        {groups.map((group) => (
          <CardLines key={group.id} group={group} onShow={onShow} />
        ))}
      </div>
    </>
  );
}
