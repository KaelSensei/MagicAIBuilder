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
 * same state (I-77 4.3), so every surface words it the same way.
 *
 * @module deck/RuleZeroCalculatedColumn
 */
import { useTranslations } from "next-intl";
import type {
  CalculatedBracketColumn,
  IncompleteReason,
} from "@/lib/rule-zero/calculated-column";

/** The `builder.details.bracketPath` sentence for each incomplete reason. */
const INCOMPLETE_NOTE_KEY = {
  comboLookupPending: "comboFloorPending",
  comboDataUnavailable: "comboFloorNotChecked",
} as const satisfies Readonly<Record<IncompleteReason, string>>;

interface RuleZeroCalculatedColumnProps {
  readonly column: CalculatedBracketColumn;
}

/** The calculated bracket, its method, and the link to how it was reached. */
export function RuleZeroCalculatedColumn({
  column,
}: RuleZeroCalculatedColumnProps) {
  const t = useTranslations("ruleZero.calculated");
  const tPath = useTranslations("builder.details.bracketPath");
  const reading = column.reading;

  return (
    <aside
      aria-label={t("label")}
      className="space-y-1 rounded border border-[var(--border)] p-2"
    >
      <p className="text-sm font-medium text-[var(--text-primary)]">
        {t("label")}
      </p>
      <p className="text-sm text-[var(--text-secondary)]">
        {t("estimate", { level: reading.estimate })}
      </p>
      {reading.complete ? null : (
        <p className="text-xs text-[var(--text-secondary)]">
          {tPath(INCOMPLETE_NOTE_KEY[reading.reason])}
        </p>
      )}
      <p className="text-xs text-[var(--text-secondary)]">
        {t("method", { version: reading.methodVersion })}
      </p>
      <p className="text-xs text-[var(--text-secondary)]">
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
