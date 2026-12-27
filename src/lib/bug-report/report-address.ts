/**
 * The address of the report form, and what it carries from the page the player
 * was on (I-52 requirements 2.1 and 2.2).
 *
 * The query string holds the page's template, the deck of a deck page and the
 * codes of an error page: never the address itself. The form reads it once and
 * drops it from the address bar. Anyone can write such an address, so each
 * value is checked when it is read.
 *
 * Pure, and in the first load of every page through the header's link.
 *
 * @module bug-report/report-address
 */
import {
  isPageTemplate,
  reportedPageOf,
  showsOneDeck,
  type PageTemplate,
} from "./page-template";

/** The form's page, without its locale. */
export const REPORT_PROBLEM_PATH = "/report-problem";

/** A deck id: the `cuid()` of `Deck.id`, or the short ids of the tests. */
export const DECK_ID_PATTERN = /^[\w-]{1,64}$/;

/** Next.js's code for a server error: digits, and since version 15 `@E` with a number. */
export const ERROR_DIGEST_PATTERN = /^\d{1,20}(?:@E\d{1,10})?$/;

/** A Sentry event id: 32 hexadecimal digits. */
export const ERROR_EVENT_ID_PATTERN = /^[a-f\d]{32}$/;

/** Where the player was when they pressed the link. */
export interface ReportOrigin {
  /** The page's locale-free path. */
  readonly path: string;
  /** The reference shown on an error page. */
  readonly errorDigest?: string;
  /** The event Sentry stored for that error. */
  readonly errorEventId?: string;
}

/** What the form knows when it opens. */
export interface ReportEntry {
  readonly page: PageTemplate;
  /** The deck the player may attach; null when the page shows none. */
  readonly deckId: string | null;
  readonly errorDigest: string | null;
  readonly errorEventId: string | null;
}

/** The locale-free address that opens the form about a page. */
export function reportAddress({
  path,
  errorDigest,
  errorEventId,
}: ReportOrigin): string {
  const { template, deckId } = reportedPageOf(path);
  if (template === REPORT_PROBLEM_PATH) return REPORT_PROBLEM_PATH;
  const query = new URLSearchParams({ page: template });
  if (deckId !== null) query.set("deck", deckId);
  if (errorDigest) query.set("error", errorDigest);
  if (errorEventId) query.set("event", errorEventId);
  return `${REPORT_PROBLEM_PATH}?${query}`;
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
    errorDigest: matching(query.get("error"), ERROR_DIGEST_PATTERN),
    errorEventId: matching(query.get("event"), ERROR_EVENT_ID_PATTERN),
  };
}

function matching(value: string | null, pattern: RegExp): string | null {
  return value !== null && pattern.test(value) ? value : null;
}
