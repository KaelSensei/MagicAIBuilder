"use client";
/**
 * The stored problem reports, for a moderator to read (I-52 slice 3). It only
 * reads: closing a report is slice 5's. It says whether an account sent a
 * report, never which one.
 *
 * @module components/bug-report/BugReportInbox
 */
import { useFormatter, useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Link } from "@/i18n/navigation";
import { BUG_REPORT_KINDS } from "@/lib/bug-report/bug-report";
import type {
  BugReportPage,
  StoredBugReport,
} from "@/lib/bug-report/bug-report-store";

/** One page of reports, and the way to the older ones. */
export function BugReportInbox({ page }: { readonly page: BugReportPage }) {
  const t = useTranslations("problemReport.inbox");
  return (
    <div className="space-y-6">
      {page.reports.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {page.reports.map((report) => (
            <li key={report.reference} className="py-5">
              <ReportEntry report={report} />
            </li>
          ))}
        </ul>
      )}
      {page.olderThan === null ? null : (
        <ButtonLink
          href={`/moderation/bug-reports?before=${page.olderThan}`}
          variant="secondary"
          className="[@media(pointer:coarse)]:min-h-11"
        >
          {t("older")}
        </ButtonLink>
      )}
    </div>
  );
}

function ReportEntry({ report }: { readonly report: StoredBugReport }) {
  const t = useTranslations("problemReport");
  const format = useFormatter();
  const kind = BUG_REPORT_KINDS.find((known) => known === report.kind);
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
  ] as const;

  return (
    <article className="min-w-0 space-y-2 text-sm">
      <h2 className="font-semibold text-[var(--text-primary)]">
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
      <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[10rem_minmax(0,1fr)]">
        {facts.map(([name, value]) =>
          value === null ? null : (
            <div key={name} className="contents">
              <dt className="text-[var(--text-secondary)]">{name}</dt>
              <dd className="min-w-0 break-words whitespace-pre-wrap">
                {value}
              </dd>
            </div>
          )
        )}
        {report.deckId === null ? null : (
          <div className="contents">
            <dt className="text-[var(--text-secondary)]">{t("sent.deckId")}</dt>
            <dd>
              <Link
                href={`/deck/${report.deckId}`}
                className="inline-flex min-h-6 items-center break-all underline [@media(pointer:coarse)]:min-h-11"
              >
                {report.deckId}
              </Link>
            </dd>
          </div>
        )}
      </dl>
    </article>
  );
}
