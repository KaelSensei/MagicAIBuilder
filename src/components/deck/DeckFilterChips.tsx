"use client";
/**
 * The active parts of the in-deck filter, each on a chip that removes it, and
 * the one control that clears them all (I-37 requirement 10.4).
 *
 * @module deck/DeckFilterChips
 */
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { cn } from "@/components/ui/utils";
import {
  NO_DECK_FILTER,
  type DeckFilterFacet,
  type DeckViewFilter,
} from "@/lib/deck/deck-view-filter";
import { useDeckFilterLabels } from "./useDeckFilterLabels";

const CONTROL_CLASS =
  "min-h-6 rounded-[var(--radius-control)] px-2 text-xs transition-colors [@media(pointer:coarse)]:min-h-11";

/** One active part of the filter. */
interface FilterChip {
  readonly key: keyof DeckViewFilter;
  readonly label: string;
}

/** The active parts of a filter, worded for the player. */
function useFilterChips(filter: DeckViewFilter): readonly FilterChip[] {
  const t = useTranslations("builder.deckFilter");
  const labels = useDeckFilterLabels();
  const { category, type, manaValue, colour } = filter;
  const text = filter.text.trim();
  const chip = (key: DeckFilterFacet, value: string): FilterChip => ({
    key,
    label: t("chip", { facet: t(`facets.${key}`), value }),
  });
  return [
    text !== "" && { key: "text" as const, label: t("textChip", { text }) },
    category !== null && chip("category", labels.category(category)),
    type !== null && chip("type", labels.type(type)),
    manaValue !== null && chip("manaValue", labels.manaValue(manaValue)),
    colour !== null && chip("colour", labels.colour(colour)),
    filter.gameChangersOnly && {
      key: "gameChangersOnly" as const,
      label: t("gameChangers"),
    },
  ].filter((entry) => entry !== false);
}

interface DeckFilterChipsProps {
  readonly filter: DeckViewFilter;
  readonly onFilterChange: (filter: DeckViewFilter) => void;
  /** Called when a press takes its own control off the page, to place the focus. */
  readonly onControlGone: () => void;
  /** Receives the first chip. */
  readonly firstChipRef: RefObject<HTMLButtonElement | null>;
}

/** The chips and "Clear all". */
export function DeckFilterChips({
  filter,
  onFilterChange,
  onControlGone,
  firstChipRef,
}: DeckFilterChipsProps) {
  const t = useTranslations("builder.deckFilter");
  const chips = useFilterChips(filter);
  const change = (next: DeckViewFilter) => {
    onFilterChange(next);
    onControlGone();
  };
  return (
    <>
      {chips.map(({ key, label }, index) => (
        <button
          key={key}
          ref={index === 0 ? firstChipRef : undefined}
          type="button"
          aria-label={t("remove", { filter: label })}
          onClick={() => change({ ...filter, [key]: NO_DECK_FILTER[key] })}
          className={cn(
            CONTROL_CLASS,
            "flex max-w-full items-center gap-1 border border-[var(--line)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
          )}
        >
          <span className="truncate">{label}</span>
          <X className="h-3 w-3 shrink-0" aria-hidden="true" />
        </button>
      ))}
      <button
        type="button"
        onClick={() => change(NO_DECK_FILTER)}
        className={cn(
          CONTROL_CLASS,
          "text-[var(--text-secondary)] underline underline-offset-2 hover:text-[var(--text-primary)]"
        )}
      >
        {t("clear")}
      </button>
    </>
  );
}
