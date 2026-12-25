"use client";
/**
 * "Rows shown": one box per row the comparison has a value for (I-106 requirement 2.4).
 *
 * @module precon/PreconRowFilter
 */
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type {
  ComparisonRow,
  ComparisonRowKind,
} from "@/lib/deck/precon-comparison";

interface PreconRowFilterProps {
  readonly rows: readonly ComparisonRow[];
  readonly hiddenRows: ReadonlySet<ComparisonRowKind>;
  readonly onToggle: (row: ComparisonRowKind) => void;
}

/** A named group of checkboxes, in the table's order. */
export function PreconRowFilter({
  rows,
  hiddenRows,
  onToggle,
}: PreconRowFilterProps) {
  const t = useTranslations("precon.comparison");
  return (
    <fieldset className="mt-4">
      <legend className="text-sm font-medium text-[var(--text-primary)]">
        {t("rowsShown")}
      </legend>
      <div className="mt-1 flex flex-wrap gap-x-5">
        {rows.map(({ row }) => (
          <label
            key={row}
            className={cn(
              "inline-flex min-h-8 cursor-pointer items-center gap-2 text-sm text-[var(--text-secondary)]",
              TOUCH_MIN_HEIGHT
            )}
          >
            <input
              type="checkbox"
              checked={!hiddenRows.has(row)}
              onChange={() => onToggle(row)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            {t(`row.${row}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
