"use client";
/**
 * The "Official floors" block of the bracket audit: one row per official
 * restriction, with its count and badge, its cards and the floor it sets,
 * under the dated Wizards text the rows read (I-77 requirements 2.1, 3.1 and
 * 4.3).
 *
 * Deck building (ui). It words the assessment's floor rows and computes
 * nothing. A row method version 1 does not let set the estimate says so; a
 * combo row the lookup left unchecked says "not checked" in the words the
 * "To reach Bracket N" list and the summary bar use. The Game Changers stand
 * under their categories (`BracketAuditGameChangers`).
 *
 * @module deck/BracketAuditFloors
 */
import { useId } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";
import type {
  BracketAssessment,
  BracketFloorRow,
} from "@/lib/deck/bracket-assessment";
import { BracketAuditCardNames } from "./BracketAuditCardNames";
import { BracketAuditGameChangers } from "./BracketAuditGameChangers";
import { BracketCountValue } from "./BracketCountValue";
import { AUDIT_PAIRS_CLASS } from "./bracket-audit-layout";
import { comboPairName } from "./combo-pair-name";
import {
  AUDIT_DATE_FORMAT,
  type CountDetail,
} from "./use-bracket-count-detail";
import { useUncheckedComboFloorNote } from "./use-unchecked-combo-floor-note";

interface BracketAuditFloorsProps {
  readonly assessment: BracketAssessment;
  readonly countDetail: CountDetail;
}

/** Lists the official floors, each with its count, badge, cards and floor. */
export function BracketAuditFloors({
  assessment,
  countDetail,
}: BracketAuditFloorsProps) {
  const t = useTranslations("deck.bracketAudit.floors");
  const format = useFormatter();
  const headingId = useId();
  const { rulesSource } = assessment;
  const sourceDate = format.dateTime(
    new Date(rulesSource.date),
    AUDIT_DATE_FORMAT
  );
  return (
    <section aria-labelledby={headingId} className="space-y-2">
      <h3
        id={headingId}
        className="text-sm font-semibold text-[var(--text-primary)]"
      >
        {t("title")}
      </h3>
      <p className="text-[var(--text-secondary)]">{t("intro")}</p>
      <p>
        <OutboundLink
          href={rulesSource.url}
          className="text-[var(--accent-text)] underline underline-offset-2"
        >
          {t("source", { date: sourceDate })}
          <span className="sr-only"> {t("opensInNewTab")}</span>
        </OutboundLink>
      </p>
      <ul className="space-y-2">
        {assessment.floors.map((row) => (
          <FloorRow
            key={row.rule}
            row={row}
            counted={assessment.estimateFloors.includes(row.rule)}
            methodVersion={assessment.methodVersion}
            countDetail={countDetail}
          />
        ))}
      </ul>
    </section>
  );
}

interface FloorRowProps {
  readonly row: BracketFloorRow;
  /** False for a row this method shows for the record only. */
  readonly counted: boolean;
  readonly methodVersion: number;
  readonly countDetail: CountDetail;
}

function FloorRow({ row, counted, methodVersion, countDetail }: FloorRowProps) {
  const t = useTranslations("deck.bracketAudit.floors");
  const headingId = useId();
  return (
    <li
      aria-labelledby={headingId}
      className="space-y-1 rounded-md border border-[var(--line)] p-2"
    >
      <h4 id={headingId} className="font-medium text-[var(--text-primary)]">
        {t(`rule.${row.rule}`)}
      </h4>
      <dl className={AUDIT_PAIRS_CLASS}>
        <dt className="text-[var(--text-secondary)]">{t("count")}</dt>
        <dd>
          {row.status === "checked" ? (
            <BracketCountValue
              count={row.count}
              certainty={row.certainty}
              detail={countDetail(row.rule, row.certainty)}
            />
          ) : (
            <NotChecked reason={row.reason} />
          )}
        </dd>
        {row.status === "checked" && <CheckedFloor row={row} />}
      </dl>
      {!counted && (
        <p className="text-xs italic text-[var(--text-secondary)]">
          {t("notCounted", { version: methodVersion })}
        </p>
      )}
    </li>
  );
}

type CheckedRow = Extract<BracketFloorRow, { status: "checked" }>;
type NotCheckedReason = Extract<
  BracketFloorRow,
  { status: "notChecked" }
>["reason"];

/** The cards, or the combos, behind a checked row and the floor it sets. */
function CheckedFloor({ row }: { readonly row: CheckedRow }) {
  const t = useTranslations("deck.bracketAudit.floors");
  return (
    <>
      <dt className="text-[var(--text-secondary)]">{t("cards")}</dt>
      <dd>
        <FloorCards row={row} />
      </dd>
      <dt className="text-[var(--text-secondary)]">{t("floor")}</dt>
      <dd>{t("floorValue", { floor: row.floor })}</dd>
    </>
  );
}

/** The names behind a checked row: combos as pairs, Game Changers by category. */
function FloorCards({ row }: { readonly row: CheckedRow }) {
  if (row.rule === "twoCardCombos") {
    return <BracketAuditCardNames names={row.combos.map(comboPairName)} />;
  }
  if (row.rule === "gameChangers") {
    return <BracketAuditGameChangers names={row.cards} />;
  }
  return <BracketAuditCardNames names={row.cards} />;
}

/**
 * A combo floor the lookup left unchecked, worded as the "To reach Bracket N"
 * list words it (I-77 4.3). That sentence already says "not checked" (or
 * "still being checked"), so no separate status precedes it.
 */
function NotChecked({ reason }: { readonly reason: NotCheckedReason }) {
  const uncheckedNote = useUncheckedComboFloorNote();
  return (
    <span className="font-medium text-[var(--text-primary)]">
      {uncheckedNote(reason)}
    </span>
  );
}
