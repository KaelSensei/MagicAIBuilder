"use client";
// Toolbar for sorting and grouping cards in the DeckEditor
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowDownAZ, ArrowUpAZ, Layers } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { CollectionBadgesToggle } from "@/components/deck/CollectionBadgesToggle";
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

/**
 * The Main zone's sort and group buttons, plus the Collection switch shared by
 * the List and Grid views. Reads and writes the deck store's sort and grouping.
 */
export function SortGroupToolbar({ children }: SortGroupToolbarProps) {
  const t = useTranslations("builder");
  const sortField = useDeckStore((s) => s.sortField);
  const sortDirection = useDeckStore((s) => s.sortDirection);
  const groupBy = useDeckStore((s) => s.groupBy);
  const setSortField = useDeckStore((s) => s.setSortField);
  const setSortDirection = useDeckStore((s) => s.setSortDirection);
  const setGroupBy = useDeckStore((s) => s.setGroupBy);

  function handleSortFieldClick(field: SortField) {
    if (field === sortField) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
    }
  }

  return (
    <div className="flex items-center gap-2 max-sm:gap-x-1 px-3 py-1.5 border-b border-[var(--line)] flex-wrap">
      {/* Sort buttons */}
      <div className="flex items-center gap-0.5">
        {SORT_OPTIONS.map(({ field, labelKey }) => {
          const label = t(`sort.fields.${labelKey}`);
          const isActive = sortField === field;
          let activeSortHint = "";
          if (isActive) {
            activeSortHint =
              sortDirection === "asc" ? t("sort.ascending") : t("sort.descending");
          }
          return (
            <button
              type="button"
              key={field}
              onClick={() => handleSortFieldClick(field)}
              className={cn(
                "flex items-center gap-0.5 rounded px-2 py-1 text-xs transition-colors",
                isActive
                  ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              )}
              title={t("actions.sortByField", { label, hint: activeSortHint }).trim()}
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
      </div>

      {/* Divider */}
      <div className="mx-1 h-4 w-px bg-[var(--line)]" />

      {/* Group by selector */}
      <div className="flex items-center gap-0.5">
        <Layers className="w-3 h-3 text-[var(--text-secondary)]" />
        {GROUP_OPTIONS.map(({ value, labelKey }) => (
          <button
            type="button"
            key={value}
            onClick={() => setGroupBy(value)}
            className={cn(
              "rounded px-2 py-1 text-xs transition-colors",
              groupBy === value
                ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
            )}
            title={t("actions.groupByField", { label: t(`sort.groups.${labelKey}`) })}
          >
            {t(`sort.groups.${labelKey}`)}
          </button>
        ))}
      </div>
      {children}

      {/* Both the List view's rows and the Grid view's cards carry the Owned
          and Buy badges, so the one switch serves both views (I-37). */}
      <CollectionBadgesToggle />
    </div>
  );
}
