"use client";
/**
 * The sort and group buttons of the main deck, and the bar that holds them from
 * `sm` up. A phone shows the same buttons in `DeckDisplaySheet`.
 *
 * @module deck/SortGroupToolbar
 */
import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowDownAZ, ArrowUpAZ, Layers } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { CollectionBadgesToggle } from "@/components/deck/CollectionBadgesToggle";
import { useDeckSort } from "@/hooks/useDeckSort";
import { useDeckStore } from "@/lib/deck/store";
import type { SortField, GroupBy } from "@/lib/deck/sort";

interface SortOption {
  field: SortField;
  /** Key under `builder.sort.fields`. */
  labelKey: string;
}

interface GroupOption {
  value: GroupBy;
  /** Key under `builder.sort.groups`. */
  labelKey: string;
}

const SORT_OPTIONS: SortOption[] = [
  { field: "cmc", labelKey: "cmc" },
  { field: "name", labelKey: "name" },
  { field: "price", labelKey: "price" },
  { field: "color", labelKey: "color" },
  { field: "type", labelKey: "type" },
];

const GROUP_OPTIONS: GroupOption[] = [
  { value: "none", labelKey: "none" },
  { value: "type", labelKey: "type" },
  { value: "cmc", labelKey: "cmc" },
  { value: "color", labelKey: "color" },
];

interface SortGroupToolbarProps {
  /** Controls of the groups on screen, shown after the group buttons. */
  readonly children?: ReactNode;
}

const ROW_CLASS = "flex items-center gap-0.5 max-sm:flex-wrap";

/**
 * The fields the toolbar offers, and last the one a column heading of the Table
 * view chose, when it is none of them: the toolbar always shows the deck's sort,
 * in the other views too.
 */
function shownSortOptions(sortField: SortField): readonly SortOption[] {
  return SORT_OPTIONS.some(({ field }) => field === sortField)
    ? SORT_OPTIONS
    : [...SORT_OPTIONS, { field: sortField, labelKey: sortField }];
}

/**
 * One button per field to sort the deck by; the chosen one pressed again turns
 * the order round. Reads and writes the deck store's sort.
 */
export function SortButtons() {
  const t = useTranslations("builder");
  const { sortField, sortDirection, sortBy } = useDeckSort();
  const directionId = useId();

  return (
    <div className={ROW_CLASS}>
      {shownSortOptions(sortField).map(({ field, labelKey }) => {
        const label = t(`sort.fields.${labelKey}`);
        const isActive = sortField === field;
        return (
          <button
            type="button"
            key={field}
            aria-pressed={isActive}
            onClick={() => sortBy(field)}
            className={cn(
              "flex items-center gap-0.5 rounded px-2 py-1 text-xs transition-colors",
              isActive
                ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
            )}
            aria-describedby={isActive ? directionId : undefined}
          >
            {label}
            {isActive && sortDirection === "asc" && (
              <ArrowUpAZ className="w-3 h-3" />
            )}
            {isActive && sortDirection === "desc" && (
              <ArrowDownAZ className="w-3 h-3" />
            )}
          </button>
        );
      })}
      {/* The chosen button's arrow, in words. */}
      <span id={directionId} hidden>
        {t(sortDirection === "asc" ? "sort.ascending" : "sort.descending")}
      </span>
    </div>
  );
}

/** One button per grouping. Reads and writes the deck store's grouping. */
export function GroupButtons() {
  const t = useTranslations("builder");
  const groupBy = useDeckStore((s) => s.groupBy);
  const setGroupBy = useDeckStore((s) => s.setGroupBy);
  return (
    <div className={ROW_CLASS}>
      {GROUP_OPTIONS.map(({ value, labelKey }) => (
        <button
          type="button"
          key={value}
          aria-pressed={groupBy === value}
          onClick={() => setGroupBy(value)}
          className={cn(
            "rounded px-2 py-1 text-xs transition-colors",
            groupBy === value
              ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
          )}
        >
          {t(`sort.groups.${labelKey}`)}
        </button>
      ))}
    </div>
  );
}

/**
 * The Main zone's sort and group buttons, plus the Collection switch shared by
 * the List and Grid views.
 */
export function SortGroupToolbar({ children }: SortGroupToolbarProps) {
  const t = useTranslations("builder.sort");
  // Under 30rem, a 1024 px screen between both side panels, the closer spacing
  // holds the French buttons on two lines instead of three (I-37).
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 border-b border-[var(--line)] flex-wrap @max-[30rem]:gap-x-0 @max-[30rem]:px-2">
      <fieldset aria-label={t("sortBy")} className="m-0 min-w-0 border-0 p-0">
        <SortButtons />
      </fieldset>

      {/* Divider */}
      <div className="mx-1 h-4 w-px bg-[var(--line)]" />

      <fieldset
        aria-label={t("groupBy")}
        className="m-0 flex min-w-0 items-center gap-0.5 border-0 p-0"
      >
        <Layers className="w-3 h-3 text-[var(--text-secondary)]" />
        <GroupButtons />
      </fieldset>
      {children}

      {/* Both the List view's rows and the Grid view's cards carry the Owned
          and Buy badges, so the one switch serves both views (I-37). */}
      <CollectionBadgesToggle />
    </div>
  );
}
