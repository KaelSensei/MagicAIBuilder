/**
 * A valid problem report for a test to vary.
 *
 * @module bug-report/testing/a-bug-report
 */
import type { BugReport, BugReportContext } from "@/lib/bug-report/bug-report";

/** An anonymous bug on a shared deck, in English, from a desktop Firefox. */
export function aBugReport(
  told: Partial<Omit<BugReport, "context">> = {},
  context: Partial<BugReportContext> = {}
): BugReport {
  return {
    reference: "K7QF2-9XMPT",
    kind: "bug",
    description: "The mana curve is empty.",
    expected: null,
    deckId: null,
    helpArticle: null,
    ...told,
    context: {
      page: "/share/[token]",
      locale: "en",
      build: "3041ae6",
      browser: "firefox",
      browserMajor: 146,
      os: "linux",
      viewport: "large",
      signedIn: false,
      errorDigest: null,
      errorEventId: null,
      ...context,
    },
  };
}
