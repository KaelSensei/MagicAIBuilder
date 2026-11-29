"use client";

/**
 * The calculated bracket beside a Rule 0 sheet's declared speed (I-15 slice 2).
 *
 * Deck building, ui. The words come from the catalogue. The number comes from
 * the column, which never writes the draft.
 *
 * @module deck/RuleZeroCalculatedColumn
 */
import { useTranslations } from "next-intl";
import type { CalculatedBracketColumn } from "@/lib/rule-zero/calculated-column";

interface RuleZeroCalculatedColumnProps {
  readonly column: CalculatedBracketColumn;
}

/** The calculated bracket, its method, and the link to how it was reached. */
export function RuleZeroCalculatedColumn({ column }: RuleZeroCalculatedColumnProps) {
  const t = useTranslations("ruleZero.calculated");
  const reading = column.reading;

  return (
    <aside
      aria-label={t("label")}
      className="space-y-1 rounded border border-[var(--border)] p-2"
    >
      <p className="text-sm font-medium text-[var(--text-primary)]">{t("label")}</p>
      {reading.kind === "estimated" ? (
        <>
          <p className="text-sm text-[var(--text-secondary)]">
            {t("estimate", { level: reading.estimate })}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {t("method", { version: reading.methodVersion })}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {t("rules", { version: reading.rulesVersionId })}
          </p>
        </>
      ) : (
        <p className="text-sm text-[var(--text-secondary)]">{t("notChecked")}</p>
      )}
      <a href={column.auditHref} className="text-sm text-[var(--text-primary)] underline">
        {t("audit")}
      </a>
    </aside>
  );
}
