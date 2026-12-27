"use client";
/**
 * One problem report as a moderator reads it: the player's words, the facts
 * sent with them, and what the team made of it. It says whether an account sent
 * the report, never which one.
 *
 * @module components/bug-report/BugReportEntry
 */
import { useId } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { BUG_REPORT_KINDS } from "@/lib/bug-report/bug-report";
import type { StoredBugReport } from "@/lib/bug-report/bug-report-store";
import { IssueLink } from "./IssueLink";

interface BugReportEntryProps {
  readonly report: StoredBugReport;
  /** Opens the state and the answer. */
  readonly onTriage: () => void;
  /** Opens the public issue. */
  readonly onPromote: () => void;
}

/** The report and its two actions. */
export function BugReportEntry({
  report,
  onTriage,
  onPromote,
}: BugReportEntryProps) {
  const t = useTranslations("problemReport");
  const format = useFormatter();
  const headingId = useId();
  const kind = BUG_REPORT_KINDS.find((known) => known === report.kind);

  return (
    <article className="min-w-0 space-y-2 text-sm">
      <h2 id={headingId} className="font-semibold text-[var(--text-primary)]">
        {report.reference} · {kind ? t(`form.kinds.${kind}`) : report.kind}
      </h2>
      <p className="text-xs text-[var(--text-secondary)]">
        {t("inbox.receivedAt")}{" "}
        <time dateTime={report.receivedAt.toISOString()}>
          {format.dateTime(report.receivedAt, {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </time>{" "}
        · {t(report.fromAccount ? "inbox.fromAccount" : "inbox.fromVisitor")}
      </p>
      <p className="break-words whitespace-pre-wrap text-[var(--text-primary)]">
        {report.description}
      </p>
      <ReportFacts report={report} />
      <div className="flex flex-wrap gap-2 pt-1">
        <Button
          variant="secondary"
          aria-describedby={headingId}
          onClick={onTriage}
        >
          {t("inbox.triage")}
        </Button>
        <Button
          variant="secondary"
          aria-describedby={headingId}
          onClick={onPromote}
        >
          {t("inbox.promote")}
        </Button>
      </div>
    </article>
  );
}

/** What was sent with the words, then the state, the answer and the issue. */
function ReportFacts({ report }: { readonly report: StoredBugReport }) {
  const t = useTranslations("problemReport");
  const browser = [report.browser, report.browserMajor]
    .filter((part) => part !== null)
    .join(" ");
  const facts = [
    [t("sent.expected"), report.expected],
    [t("sent.page"), report.page],
    [t("sent.locale"), report.locale],
    [t("sent.browser"), `${browser}, ${report.os}, ${report.viewport}`],
    [t("sent.build"), report.build],
    [t("sent.errorDigest"), report.errorDigest],
    [t("sent.errorEventId"), report.errorEventId],
    [
      t("sent.deckId"),
      report.deckId === null ? null : (
        <Link
          href={`/deck/${report.deckId}`}
          className="inline-flex min-h-6 items-center break-all underline [@media(pointer:coarse)]:min-h-11"
        >
          {report.deckId}
        </Link>
      ),
    ],
    [t("inbox.state"), t(`status.${report.status}.name`)],
    [t("inbox.answer"), report.answer],
    [
      t("inbox.issue"),
      report.issueNumber === null ? null : (
        <IssueLink issueNumber={report.issueNumber}>
          #{report.issueNumber}
        </IssueLink>
      ),
    ],
  ] as const;

  return (
    <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[10rem_minmax(0,1fr)]">
      {facts.map(([name, value]) =>
        value === null ? null : (
          <div key={name} className="contents">
            <dt className="text-[var(--text-secondary)]">{name}</dt>
            <dd className="min-w-0 break-words whitespace-pre-wrap">{value}</dd>
          </div>
        )
      )}
    </dl>
  );
}
