/**
 * What the report form learns from the address that opened it (I-52
 * requirements 2.1 and 2.2). Anyone can write such an address, so each value is
 * checked when it is read.
 *
 * Pure. Apart from `report-address.ts`, which writes the address, because every
 * page's first load holds that one and only the form reads.
 *
 * @module bug-report/report-entry
 */
import { helpSlugOf, type HelpSlug } from "@/lib/help/help-paths";
import {
  HELP_ARTICLE_PAGE,
  isPageTemplate,
  showsOneDeck,
  type PageTemplate,
} from "./page-template";
import { REPORT_PROBLEM_PATH } from "./report-address";

/** A deck id: the `cuid()` of `Deck.id`, or the short ids of the tests. */
export const DECK_ID_PATTERN = /^[\w-]{1,64}$/;

/** Next.js's code for a server error: digits, and since version 15 `@E` with a number. */
export const ERROR_DIGEST_PATTERN = /^\d{1,20}(?:@E\d{1,10})?$/;

/** A Sentry event id: 32 hexadecimal digits. */
export const ERROR_EVENT_ID_PATTERN = /^[a-f\d]{32}$/;

/** What the form knows when it opens. */
export interface ReportEntry {
  readonly page: PageTemplate;
  /** The deck the player may attach; null when the page shows none. */
  readonly deckId: string | null;
  /** The help article the player was reading (I-64 requirement 7.1). */
  readonly helpArticle: HelpSlug | null;
  readonly errorDigest: string | null;
  readonly errorEventId: string | null;
}

/**
 * What a link told the form.
 *
 * @param search - the address's query string, with or without its `?`
 */
export function readReportEntry(search: string): ReportEntry {
  const query = new URLSearchParams(search);
  const named = query.get("page");
  const page = isPageTemplate(named) ? named : REPORT_PROBLEM_PATH;
  return {
    page,
    deckId: showsOneDeck(page)
      ? matching(query.get("deck"), DECK_ID_PATTERN)
      : null,
    helpArticle:
      page === HELP_ARTICLE_PAGE
        ? helpSlugOf(query.get("article") ?? "")
        : null,
    errorDigest: matching(query.get("error"), ERROR_DIGEST_PATTERN),
    errorEventId: matching(query.get("event"), ERROR_EVENT_ID_PATTERN),
  };
}

function matching(value: string | null, pattern: RegExp): string | null {
  return value !== null && pattern.test(value) ? value : null;
}
