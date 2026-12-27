"use client";
/**
 * "What will be sent": every value of the report as it leaves the browser
 * (I-52 requirement 3.2). The rows are read from the report itself, and the
 * compiler asks for a row for each of its fields, so the list cannot leave
 * one out.
 *
 * @module components/bug-report/WhatWillBeSent
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import {
  UNKNOWN_BUILD,
  type BugReport,
  type BugReportContext,
} from "@/lib/bug-report/bug-report";
import type { DeviceSummary } from "@/lib/bug-report/device-summary";

type Field = Exclude<keyof BugReport, "context"> | keyof BugReportContext;

/** Names written alike in every language. */
const BROWSER_NAMES: Readonly<
  Record<Exclude<DeviceSummary["browser"], "other">, string>
> = {
  chrome: "Chrome",
  edge: "Edge",
  firefox: "Firefox",
  safari: "Safari",
  opera: "Opera",
  samsung: "Samsung Internet",
};
const SYSTEM_NAMES: Readonly<
  Record<Exclude<DeviceSummary["os"], "other">, string>
> = {
  windows: "Windows",
  macos: "macOS",
  linux: "Linux",
  chromeos: "ChromeOS",
  android: "Android",
  ios: "iOS",
};

/** A field's name and its value in words; no value when the report holds none. */
type Row = readonly [name: string, value: string | null];

/** One row per field, in the order they are listed. */
function useRows(report: BugReport): Readonly<Record<Field, Row>> {
  const t = useTranslations("problemReport");
  const common = useTranslations("common");
  const { context } = report;
  const { browser, browserMajor, os } = context;
  const account = context.signedIn ? "linked" : "anonymous";
  return {
    kind: [t("sent.kind"), t(`form.kinds.${report.kind}`)],
    description: [t("sent.description"), report.description || null],
    expected: [t("sent.expected"), report.expected],
    page: [t("sent.page"), context.page],
    deckId: [t("sent.deckId"), report.deckId],
    errorDigest: [t("sent.errorDigest"), context.errorDigest],
    errorEventId: [t("sent.errorEventId"), context.errorEventId],
    signedIn: [t("sent.signedIn"), t(`sent.account.${account}`)],
    locale: [t("sent.locale"), common(`locale.${context.locale}`)],
    browser: [
      t("sent.browser"),
      browser === "other" ? t("sent.other") : BROWSER_NAMES[browser],
    ],
    browserMajor: [t("sent.browserMajor"), browserMajor?.toString() ?? null],
    os: [t("sent.os"), os === "other" ? t("sent.other") : SYSTEM_NAMES[os]],
    viewport: [t("sent.viewport"), t(`sent.viewports.${context.viewport}`)],
    build: [
      t("sent.build"),
      context.build === UNKNOWN_BUILD ? t("sent.other") : context.build,
    ],
    reference: [t("sent.reference"), report.reference],
  };
}

/** The list of what a report carries, field by field. */
export function WhatWillBeSent({ report }: { readonly report: BugReport }) {
  const t = useTranslations("problemReport.sent");
  const titleId = useId();
  const rows = Object.entries(useRows(report));

  return (
    <section
      aria-labelledby={titleId}
      className="rounded-[var(--lumen-radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm"
    >
      <h2 id={titleId} className="font-semibold text-[var(--text-primary)]">
        {t("title")}
      </h2>
      <p className="mt-1 text-[var(--text-secondary)]">{t("intro")}</p>
      <dl className="mt-3 divide-y divide-[var(--line)]">
        {rows.map(([field, [name, value]]) =>
          value === null ? null : (
            <div
              key={field}
              className="grid gap-x-4 py-2 sm:grid-cols-[10rem_minmax(0,1fr)]"
            >
              <dt className="text-[var(--text-secondary)]">{name}</dt>
              <dd className="min-w-0 break-words whitespace-pre-wrap text-[var(--text-primary)]">
                {value}
              </dd>
            </div>
          )
        )}
      </dl>
    </section>
  );
}
