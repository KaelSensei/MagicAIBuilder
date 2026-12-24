"use client";
/**
 * The fields of the in-deck filter (I-37 requirement 10.1): a text, a list for
 * each value a card has one of, and the Game Changers.
 *
 * Deck building (ui), drawn by `DeckFilterBar`. Every list starts with "Any",
 * which names what the list picks, so no field needs a label of its own above
 * it: a phone has little height left for the cards.
 *
 * @module deck/DeckFilterFields
 */
import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import { fieldShellClassName, Input } from "@/components/ui/Input";
import { cn } from "@/components/ui/utils";
import { deckFilterOptions } from "@/lib/deck/deck-filter-options";
import type {
  DeckFilterFacet,
  DeckViewFilter,
} from "@/lib/deck/deck-view-filter";
import { formatReadsGameChangers } from "@/lib/deck/game-changer-mark";
import type { DeckCard } from "@/lib/deck/types";
import { useDeckFilterLabels } from "./useDeckFilterLabels";

/**
 * A field's size: 44 px on a touch screen (I-117 requirement 6.1), and 16 px
 * text there, because iOS zooms the page into a field with smaller text.
 */
const FIELD_CLASS =
  "min-w-0 px-2 py-1 text-xs [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:text-base";

interface FacetSelectProps<T extends string | number> {
  readonly facet: DeckFilterFacet;
  readonly values: readonly T[];
  readonly picked: T | null;
  readonly labelOf: (value: T) => string;
  readonly onPick: (value: T | null) => void;
}

/** One value to pick, or any. */
function FacetSelect<T extends string | number>({
  facet,
  values,
  picked,
  labelOf,
  onPick,
}: FacetSelectProps<T>) {
  const t = useTranslations("builder.deckFilter");
  return (
    <select
      aria-label={t(`facets.${facet}`)}
      value={picked ?? ""}
      onChange={(event) =>
        onPick(
          values.find((value) => String(value) === event.target.value) ?? null
        )
      }
      className={cn(fieldShellClassName, FIELD_CLASS)}
    >
      <option value="">{t(`any.${facet}`)}</option>
      {values.map((value) => (
        <option key={value} value={value}>
          {labelOf(value)}
        </option>
      ))}
    </select>
  );
}

interface DeckFilterFieldsProps {
  /** The deck's rows, every zone: the lists offer the values they hold. */
  readonly cards: readonly DeckCard[];
  /** The deck's stored format: only one with brackets reads the Game Changers. */
  readonly format: string;
  readonly filter: DeckViewFilter;
  readonly onFilterChange: (filter: DeckViewFilter) => void;
  /** Ends the first line, on a phone. */
  readonly closeButton: ReactNode;
}

interface ValueFieldsProps extends Omit<DeckFilterFieldsProps, "closeButton"> {
  readonly id: string;
  /** Wider screens always show the lists. */
  readonly isOpenOnPhone: boolean;
}

/** The lists and the Game Changers box. */
function ValueFields({
  id,
  isOpenOnPhone,
  cards,
  format,
  filter,
  onFilterChange,
}: ValueFieldsProps) {
  const t = useTranslations("builder.deckFilter");
  const labels = useDeckFilterLabels();
  const options = deckFilterOptions(cards, filter);
  const change = (part: Partial<DeckViewFilter>) =>
    onFilterChange({ ...filter, ...part });

  return (
    <fieldset
      id={id}
      aria-label={t("more")}
      className={cn(
        "grid min-w-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap",
        !isOpenOnPhone && "max-sm:hidden"
      )}
    >
      <FacetSelect
        facet="category"
        values={options.category}
        picked={filter.category}
        labelOf={labels.category}
        onPick={(category) => change({ category })}
      />
      <FacetSelect
        facet="type"
        values={options.type}
        picked={filter.type}
        labelOf={labels.type}
        onPick={(type) => change({ type })}
      />
      <FacetSelect
        facet="manaValue"
        values={options.manaValue}
        picked={filter.manaValue}
        labelOf={labels.manaValue}
        onPick={(manaValue) => change({ manaValue })}
      />
      <FacetSelect
        facet="colour"
        values={options.colour}
        picked={filter.colour}
        labelOf={labels.colour}
        onPick={(colour) => change({ colour })}
      />
      {formatReadsGameChangers(format) && (
        <label className="col-span-2 flex min-h-6 items-center gap-2 text-xs text-[var(--text-secondary)] [@media(pointer:coarse)]:min-h-11">
          <input
            type="checkbox"
            checked={filter.gameChangersOnly}
            onChange={(event) =>
              change({ gameChangersOnly: event.target.checked })
            }
            className="h-4 w-4 accent-[var(--accent)]"
          />
          {t("gameChangers")}
        </label>
      )}
    </fieldset>
  );
}

/**
 * The filter's fields. On a phone the lists fold behind a button, so that what
 * the typed words found stays in view under the bar.
 */
export function DeckFilterFields({
  closeButton,
  ...fields
}: DeckFilterFieldsProps) {
  const { filter, onFilterChange } = fields;
  const t = useTranslations("builder.deckFilter");
  const [isOpenOnPhone, setIsOpenOnPhone] = useState(false);
  const valuesId = useId();

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        {/* The player pressed "Find a card" to type one: the field mounts then. */}
        <Input
          autoFocus
          type="search"
          aria-label={t("text")}
          placeholder={t("text")}
          value={filter.text}
          onChange={(event) =>
            onFilterChange({ ...filter, text: event.target.value })
          }
          className={cn(FIELD_CLASS, "flex-1")}
        />
        <button
          type="button"
          aria-label={t("more")}
          title={t("more")}
          aria-expanded={isOpenOnPhone}
          aria-controls={valuesId}
          onClick={() => setIsOpenOnPhone((open) => !open)}
          className={cn(
            "flex min-h-8 min-w-8 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] text-[var(--text-primary)] sm:hidden [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11",
            isOpenOnPhone && "bg-[var(--accent-soft)]"
          )}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        </button>
        {closeButton}
      </div>
      <ValueFields {...fields} id={valuesId} isOpenOnPhone={isOpenOnPhone} />
    </div>
  );
}
