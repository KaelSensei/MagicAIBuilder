"use client";
/**
 * The collection page's controls over what it lists: words, filter, set,
 * order and layout.
 *
 * Collection context, page UI. The choices live in `useCollectionView`. On a
 * phone the words and the layout share the first line, and each list has its own,
 * wide enough to say which way an order runs.
 *
 * @module components/collection/CollectionViewControls
 */
import { useTranslations } from "next-intl";
import { LayoutGrid, List, Search } from "lucide-react";
import { fieldShellClassName, Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { CollectionViewChoices } from "@/hooks/useCollectionView";
import type { CollectionLayout } from "@/lib/collection/collection-view-preference";
import type { CollectionCard } from "@/lib/collection/types";
import {
  COLLECTION_FILTERS,
  COLLECTION_SORTS,
  formatCollectionSort,
  parseCollectionFilter,
  parseCollectionSort,
} from "@/lib/collection/collection-view";
import { CollectionSetFilter } from "./CollectionSetFilter";

const SELECT_CLASS = cn(
  fieldShellClassName,
  TOUCH_MIN_HEIGHT,
  "h-10 min-w-0 px-3"
);

interface CollectionViewControlsProps {
  /** Every owned row, whose sets the player chooses from. */
  readonly rows: readonly CollectionCard[];
  readonly choices: CollectionViewChoices;
}

/** The search field, the layout switch, "Show", the set and "Sort by". */
export function CollectionViewControls({
  rows,
  choices,
}: CollectionViewControlsProps) {
  const t = useTranslations("collection");
  const { query, view, layout } = choices;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <div className="relative min-w-0 max-w-md flex-1 basis-48">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
        <Input
          type="text"
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          value={query}
          onChange={(event) => choices.setQuery(event.target.value)}
          className="w-full pl-10"
        />
      </div>
      <LayoutSwitch layout={layout} onChoose={choices.chooseLayout} />
      <div className="flex w-full flex-col gap-2 sm:ml-auto sm:w-auto sm:flex-row sm:flex-wrap">
        <select
          aria-label={t("filter.label")}
          value={view.filter}
          onChange={(event) => {
            const chosen = parseCollectionFilter(event.target.value);
            if (chosen) choices.setFilter(chosen);
          }}
          className={SELECT_CLASS}
        >
          {COLLECTION_FILTERS.map((filter) => (
            <option key={filter} value={filter}>
              {t(`filter.${filter}`)}
            </option>
          ))}
        </select>
        <CollectionSetFilter
          rows={rows}
          chosen={view.set}
          onChoose={choices.setCardSet}
        />
        <select
          aria-label={t("sort.label")}
          value={formatCollectionSort(view.sort)}
          onChange={(event) => {
            const chosen = parseCollectionSort(event.target.value);
            if (chosen) choices.chooseSort(chosen);
          }}
          className={SELECT_CLASS}
        >
          {COLLECTION_SORTS.map((sort) => (
            <option
              key={formatCollectionSort(sort)}
              value={formatCollectionSort(sort)}
            >
              {t(`sort.${sort.key}.${sort.dir}`)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

/** Card images, or rows with their figures. */
function LayoutSwitch({
  layout,
  onChoose,
}: {
  readonly layout: CollectionLayout;
  readonly onChoose: (layout: CollectionLayout) => void;
}) {
  const t = useTranslations("collection");
  return (
    <SegmentedControl
      aria-label={t("viewMode.layout")}
      options={[
        {
          value: "grid",
          label: t("viewMode.gridView"),
          icon: <LayoutGrid className="w-4 h-4" />,
          hideLabel: true,
        },
        {
          value: "list",
          label: t("viewMode.listView"),
          icon: <List className="w-4 h-4" />,
          hideLabel: true,
        },
      ]}
      value={layout}
      onChange={onChoose}
      size="touch"
      className="border border-[var(--line)]"
    />
  );
}
