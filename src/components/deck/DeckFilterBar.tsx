"use client";
/**
 * The in-deck filter bar (I-37 requirements 10.1 and 10.4): the fields that
 * pick the cards to show, how many of the open zone's are shown and, when none
 * is, the zones that hold some.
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
import type { DeckCard, DeckZone } from "@/lib/deck/types";
import type { ZoneTally } from "@/lib/deck/zone-tally";
import { DeckFilterChips } from "./DeckFilterChips";
import { DeckFilterFields } from "./DeckFilterFields";
import { DeckFilterNoMatch } from "./DeckFilterNoMatch";

/** What the editor passes to the bar. */
export interface DeckFilterBarProps {
  /** Whether the fields show; closed, the bar keeps the count and the chips. */
  readonly isOpen: boolean;
  /** Closes the fields on a phone, where they hide the button that opened them. */
  readonly closeButton: ReactNode;
  /** The zone on screen. */
  readonly zone: DeckZone;
  /** The deck's rows, every zone, whatever the filter hides. */
  readonly cards: readonly DeckCard[];
  /** The deck's stored format. */
  readonly format: string;
  readonly filter: DeckViewFilter;
  readonly onFilterChange: (filter: DeckViewFilter) => void;
  /** Called when a chip or "Clear all" is pressed and leaves the page. */
  readonly onControlGone: () => void;
  /**
   * Whether the first chip is to take the focus now, asked at each change of
   * the filter: a figure pressed in the statistics leaves the player there.
   */
  readonly takeFocusRequest: () => boolean;
  /** The copies the filter keeps in each zone, out of those the tabs count. */
  readonly tally: ZoneTally;
  /** English names of the cards just added to this zone that the filter hides. */
  readonly hiddenAdditions: readonly string[];
  /** Opens another zone, where the filter finds cards. */
  readonly onOpenZone: (zone: DeckZone) => void;
}

/** The bar, under the zone's own controls. */
export function DeckFilterBar({
  isOpen,
  closeButton,
  zone,
  cards,
  format,
  filter,
  onFilterChange,
  onControlGone,
  takeFocusRequest,
  tally,
  hiddenAdditions,
  onOpenZone,
}: DeckFilterBarProps) {
  const t = useTranslations("builder.deckFilter");
  const formatter = useFormatter();
  const translationOf = useLocalizedDeckLookup();
  const isOn = isDeckFilterOn(filter);
  const firstChipRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (takeFocusRequest()) firstChipRef.current?.focus();
  }, [filter, takeFocusRequest]);
  const { shown, total } = tally[zone];
  return (
    <>
      <section
        aria-label={t("label")}
        className="border-b border-[var(--line)] px-3 py-2"
      >
        {isOpen && (
          <DeckFilterFields
            cards={cards}
            format={format}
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
            {isOn && t("showing", { shown, total })}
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
              cards: formatter.list(
                hiddenAdditions.map(
                  (name) => translationOf(name)?.name ?? name
                ),
                { type: "conjunction" }
              ),
              zone,
            })}
        </output>
      </section>
      {/* A deck that holds nothing says so in its own words. */}
      {isOn && shown === 0 && cards.length > 0 && (
        <DeckFilterNoMatch zone={zone} tally={tally} onOpenZone={onOpenZone} />
      )}
    </>
  );
}
