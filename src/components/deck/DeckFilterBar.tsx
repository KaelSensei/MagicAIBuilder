"use client";
/**
 * The in-deck filter bar (I-37 requirements 10.1 and 10.4): the fields that
 * pick the cards of the main deck to show, and how many are shown.
 *
 * Deck building (ui), loaded on demand by `MainZoneToolbar`. It holds no
 * state: the filter is `useDeckViewFilter`'s.
 *
 * @module deck/DeckFilterBar
 */
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, type ReactNode } from "react";
import {
  isDeckFilterOn,
  type DeckViewFilter,
} from "@/lib/deck/deck-view-filter";
import { useLocalizedDeckLookup } from "@/components/card/LocalizedDeckTextContext";
import { cn } from "@/components/ui/utils";
import type { DeckCard } from "@/lib/deck/types";
import { DeckFilterChips } from "./DeckFilterChips";
import { DeckFilterFields } from "./DeckFilterFields";

/** What the editor passes to the bar. */
export interface DeckFilterBarProps {
  /** Whether the fields show; closed, the bar keeps the count and the chips. */
  readonly isOpen: boolean;
  /** Closes the fields on a phone, where they hide the button that opened them. */
  readonly closeButton: ReactNode;
  /** The main deck's rows, whatever the filter hides. */
  readonly cards: readonly DeckCard[];
  readonly filter: DeckViewFilter;
  readonly onFilterChange: (filter: DeckViewFilter) => void;
  /** Called when a chip or "Clear all" is pressed and leaves the page. */
  readonly onControlGone: () => void;
  /**
   * Whether the first chip is to take the focus now, asked at each change of
   * the filter: a figure pressed in the statistics leaves the player there.
   */
  readonly takeFocusRequest: () => boolean;
  /** Copies the filter keeps, command zone included. */
  readonly shownCopies: number;
  /** The deck's copies, as the Main tab counts them. */
  readonly totalCopies: number;
  /** English names of the cards just added that the filter hides. */
  readonly hiddenAdditions: readonly string[];
}

/** The bar, under the sort and group toolbar. */
export function DeckFilterBar({
  isOpen,
  closeButton,
  cards,
  filter,
  onFilterChange,
  onControlGone,
  takeFocusRequest,
  shownCopies,
  totalCopies,
  hiddenAdditions,
}: DeckFilterBarProps) {
  const t = useTranslations("builder.deckFilter");
  const format = useFormatter();
  const translationOf = useLocalizedDeckLookup();
  const isOn = isDeckFilterOn(filter);
  const firstChipRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (takeFocusRequest()) firstChipRef.current?.focus();
  }, [filter, takeFocusRequest]);
  return (
    <section
      aria-label={t("label")}
      className="border-b border-[var(--line)] px-3 py-2"
    >
      {isOpen && (
        <DeckFilterFields
          cards={cards}
          filter={filter}
          onFilterChange={onFilterChange}
          closeButton={closeButton}
        />
      )}
      <div
        className={cn(
          "flex flex-wrap items-center gap-2",
          isOn && isOpen && "mt-2"
        )}
      >
        <output className="text-xs text-[var(--text-secondary)]">
          {isOn && t("showing", { shown: shownCopies, total: totalCopies })}
        </output>
        {isOn && (
          <DeckFilterChips
            filter={filter}
            onFilterChange={onFilterChange}
            onControlGone={onControlGone}
            firstChipRef={firstChipRef}
          />
        )}
      </div>
      <output className="line-clamp-2 text-xs text-[var(--text-primary)] [&:not(:empty)]:mt-2">
        {hiddenAdditions.length > 0 &&
          t("hiddenAdditions", {
            count: hiddenAdditions.length,
            cards: format.list(
              hiddenAdditions.map((name) => translationOf(name)?.name ?? name),
              { type: "conjunction" }
            ),
          })}
      </output>
    </section>
  );
}
