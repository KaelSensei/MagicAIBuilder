"use client";

/**
 * The calculated bracket beside a Rule 0 sheet's declared speed (I-15 slice 2).
 *
 * Deck building, ui. The words come from the catalogue. The number comes from
 * the column, which never writes the draft. The sheet mounts it only for a
 * format with bracket scoring, so the estimate it links to is on the page.
 *
 * An incomplete estimate says so under the number, in the sentence the
 * "To reach Bracket N" list and the badge's `ComboLookupNote` use for the
 * same state (I-77 4.3), read through `useUncheckedComboFloorNote`, so every
 * surface words it the same way.
 *
 * @module deck/RuleZeroCalculatedColumn
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import type { CalculatedBracketColumn } from "@/lib/rule-zero/calculated-column";
import { useUncheckedComboFloorNote } from "./use-unchecked-combo-floor-note";

interface RuleZeroCalculatedColumnProps {
  readonly column: CalculatedBracketColumn;
}

/** The calculated bracket, its method, and the link to how it was reached. */
export function RuleZeroCalculatedColumn({
  column,
}: RuleZeroCalculatedColumnProps) {
  const t = useTranslations("ruleZero.calculated");
  const uncheckedNote = useUncheckedComboFloorNote();
  const labelId = useId();
  const reading = column.reading;

  return (
    <aside
      aria-labelledby={labelId}
      className="space-y-1 rounded border border-[var(--border)] p-2"
    >
      <p
        id={labelId}
        className="text-sm font-medium text-[var(--text-primary)]"
      >
        {t("label")}
      </p>
      <p className="text-sm text-[var(--text-secondary)]">
        {t("estimate", { level: reading.estimate })}
      </p>
      {reading.complete ? null : (
        <p className="text-xs text-[var(--text-secondary)]">
          {uncheckedNote(reading.reason)}
        </p>
      )}
      <p className="text-xs text-[var(--text-secondary)]">
        {t("method", { version: reading.methodVersion })}
      </p>
      <p className="break-words text-xs text-[var(--text-secondary)]">
        {t("rules", { version: reading.rulesVersionId })}
      </p>
      <a
        href={column.auditHref}
        className="text-sm text-[var(--text-primary)] underline"
      >
        {t("audit")}
      </a>
    </aside>
  );
}
