/**
 * The problem reports a player sent, for them to follow: what they wrote, what
 * became of it in simple words, and the team's answer (I-52 requirement 2.6).
 *
 * It draws a `SentBugReport`, which holds no technical fact, no other player's
 * report and no moderator.
 *
 * @module components/bug-report/MyReports
 */
import { useId } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { EmptyState } from "@/components/help/EmptyState";
import { BUG_REPORT_KINDS } from "@/lib/bug-report/bug-report";
import type { SentBugReport } from "@/lib/bug-report/bug-report-store";
import { IssueLink } from "./IssueLink";

interface MyReportsProps {
  /** Newest first. */
  readonly reports: readonly SentBugReport[];
  /** How many the page reads at most: a list that long may leave older ones out. */
  readonly limit: number;
}

/** The player's reports, or that there is none. */
export function MyReports({ reports, limit }: MyReportsProps) {
  const t = useTranslations("problemReport.mine");
  if (reports.length === 0) {
    // The page has the button that sends one, above.
    return <EmptyState help="troubleshooting">{t("empty")}</EmptyState>;
  }
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {reports.map((report) => (
          <li key={report.reference} className="py-5">
            <MyReport report={report} />
          </li>
        ))}
      </ul>
      {reports.length < limit ? null : (
        <p className="text-sm text-[var(--text-secondary)]">
          {t("onlyLatest", { count: limit })}
        </p>
      )}
    </div>
  );
}

function MyReport({ report }: { readonly report: SentBugReport }) {
  const t = useTranslations("problemReport");
  const aboutId = useId();
  const kind = BUG_REPORT_KINDS.find((known) => known === report.kind);
  const about = [kind ? t(`form.kinds.${kind}`) : null, report.reference]
    .filter((part) => part !== null)
    .join(" · ");

  return (
    <article className="min-w-0 space-y-2 text-sm">
      <h2
        aria-describedby={aboutId}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t(`status.${report.status}.name`)}
      </h2>
      <p id={aboutId} className="text-xs text-[var(--text-secondary)]">
        {about}
        {" · "}
        {t("mine.sentAt")} <Day date={report.receivedAt} />
        {report.triagedAt === null ? null : (
          <>
            {" · "}
            {t("mine.updatedAt")} <Day date={report.triagedAt} />
          </>
        )}
      </p>
      <p className="text-[var(--text-primary)]">
        {t(`status.${report.status}.meaning`)}
      </p>
      <dl className="space-y-2">
        {report.answer === null ? null : (
          <Said name={t("mine.answer")} text={report.answer} />
        )}
        <Said name={t("sent.description")} text={report.description} />
        {report.expected === null ? null : (
          <Said name={t("sent.expected")} text={report.expected} />
        )}
      </dl>
      {report.issueNumber === null ? null : (
        <p>
          <IssueLink issueNumber={report.issueNumber}>
            {t("mine.issue")} {t("promote.opens")}
          </IssueLink>
        </p>
      )}
    </article>
  );
}

function Day({ date }: { readonly date: Date }) {
  const format = useFormatter();
  return (
    <time dateTime={date.toISOString()}>
      {format.dateTime(date, { dateStyle: "medium" })}
    </time>
  );
}

function Said({
  name,
  text,
}: {
  readonly name: string;
  readonly text: string;
}) {
  return (
    <div>
      <dt className="text-xs text-[var(--text-secondary)]">{name}</dt>
      <dd className="border-l-2 border-[var(--line)] pl-3 whitespace-pre-wrap wrap-anywhere text-[var(--text-primary)]">
        {text}
      </dd>
    </div>
  );
}
