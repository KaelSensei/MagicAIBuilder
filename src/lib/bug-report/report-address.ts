/**
 * The address of the report form, and what it carries from the page the player
 * was on (I-52 requirements 2.1 and 2.2).
 *
 * The query string holds the page's template, the deck of a deck page, the
 * article of a help page and the codes of an error page: never the address
 * itself. The form reads it once
 * (`report-entry.ts`) and drops it from the address bar.
 *
 * Pure, and in the first load of every page through the header's link.
 *
 * @module bug-report/report-address
 */
import { reportedPageOf } from "./page-template";

/** The form's page, without its locale. */
export const REPORT_PROBLEM_PATH = "/report-problem";

/** Where the player was when they pressed the link. */
export interface ReportOrigin {
  /** The page's locale-free path. */
  readonly path: string;
  /** The reference shown on an error page. */
  readonly errorDigest?: string;
  /** The event Sentry stored for that error. */
  readonly errorEventId?: string;
}

/** The locale-free address that opens the form about a page. */
export function reportAddress({
  path,
  errorDigest,
  errorEventId,
}: ReportOrigin): string {
  const { template, deckId, helpArticle } = reportedPageOf(path);
  if (template === REPORT_PROBLEM_PATH) return REPORT_PROBLEM_PATH;
  const query = new URLSearchParams({ page: template });
  if (deckId !== null) query.set("deck", deckId);
  if (helpArticle !== null) query.set("article", helpArticle);
  if (errorDigest) query.set("error", errorDigest);
  if (errorEventId) query.set("event", errorEventId);
  return `${REPORT_PROBLEM_PATH}?${query}`;
}
