"use client";
/**
 * The meta-shifts section of the meta panel: what moved in the commander's
 * EDHREC list since the baseline snapshot, or why there is nothing to show yet.
 *
 * Meta-insights context, `ui/`. Presentational: `useMetaPanel` supplies the
 * report and the movements worth a line.
 *
 * @module meta-insights/ui/MetaShiftsSection
 */
import { useFormatter, useTranslations } from "next-intl";
import { StatusIcon } from "@/components/ui/StatusIcon";
import type { MetaShiftsSectionModel } from "@/modules/meta-insights/client/useMetaPanel";
import { MetaShiftRow } from "./MetaShiftRow";
import { SkeletonRows } from "./SkeletonRows";

/** The section's model. */
export interface MetaShiftsSectionProps {
  readonly shifts: MetaShiftsSectionModel;
}

/**
 * The section, titled "Meta shifts", with the baseline date beside it once a
 * report exists. Without a report it tells "no history yet" from "recorded
 * once", by the snapshot count; with a report and no movement, it says nothing
 * moved by more than a point. Under the list, one line per sign shown says why
 * a "≥" or "≤" figure is a bound: a hover title would hide it from touch and
 * keyboard (I-64 requirement 4.5).
 */
export function MetaShiftsSection({ shifts }: MetaShiftsSectionProps) {
  const t = useTranslations("deck");
  const format = useFormatter();
  const { report, movements } = shifts;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[0.6875rem] text-[var(--text-secondary)] font-medium">
          {t("meta.shifts.title")}
        </p>
        {report && (
          <span className="text-[0.6875rem] text-[var(--text-secondary)]/70 shrink-0">
            {t("meta.shifts.since", {
              date: format.dateTime(new Date(report.baselineCapturedOn)),
            })}
          </span>
        )}
      </div>

      {shifts.isLoading && !report && <SkeletonRows count={3} />}

      {shifts.error && (
        <div className="flex items-center gap-1.5 text-[var(--tone-danger)] text-xs">
          <StatusIcon status="error" />
          {t("meta.shifts.error")}
        </div>
      )}

      {!shifts.isLoading && !shifts.error && !report && (
        <p className="text-xs text-[var(--text-secondary)] py-1">
          {shifts.snapshotCount > 0
            ? t("meta.shifts.pending")
            : t("meta.shifts.empty")}
        </p>
      )}

      {report && movements.length === 0 && (
        <p className="text-xs text-[var(--text-secondary)] py-1">
          {t("meta.shifts.steadyOnly")}
        </p>
      )}

      {movements.length > 0 && (
        <div className="space-y-0.5">
          {movements.map((shift) => (
            <MetaShiftRow key={`${shift.kind}:${shift.name}`} shift={shift} />
          ))}
        </div>
      )}

      {movements.some((shift) => shift.kind === "entered") && (
        <BoundNote sign="≥">{t("meta.shifts.enteredHint")}</BoundNote>
      )}
      {movements.some((shift) => shift.kind === "left") && (
        <BoundNote sign="≤">{t("meta.shifts.leftHint")}</BoundNote>
      )}
    </div>
  );
}

interface BoundNoteProps {
  /** The sign the rows it explains put before their figure. */
  readonly sign: "≥" | "≤";
  readonly children: string;
}

/** Why the figures with this sign are bounds, said once for every row that has it. */
function BoundNote({ sign, children }: BoundNoteProps) {
  return (
    <p className="flex gap-1 text-[0.6875rem] text-[var(--text-secondary)]">
      <span className="font-semibold">{sign}</span>
      <span>{children}</span>
    </p>
  );
}
