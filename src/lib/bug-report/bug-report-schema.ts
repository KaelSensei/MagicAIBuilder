/**
 * The body `POST /api/bug-reports` accepts: the fields of {@link BugReport}
 * and no other (I-52 requirement 3.1). A request that adds one, such as an
 * address or a user agent, is refused rather than trimmed.
 *
 * @module bug-report/bug-report-schema
 */
import { z } from "zod";
import { SUPPORTED_LOCALES } from "@/i18n/routing";
import { HELP_SLUGS } from "@/lib/help/help-paths";
import {
  BUG_REPORT_KINDS,
  MAX_DESCRIPTION_LENGTH,
  MAX_EXPECTED_LENGTH,
  REFERENCE_PATTERN,
  UNKNOWN_BUILD,
  type BugReport,
} from "./bug-report";
import {
  BROWSERS,
  MAX_BROWSER_MAJOR,
  SYSTEMS,
  VIEWPORTS,
} from "./device-summary";
import { HELP_ARTICLE_PAGE, PAGE_TEMPLATES } from "./page-template";
import {
  DECK_ID_PATTERN,
  ERROR_DIGEST_PATTERN,
  ERROR_EVENT_ID_PATTERN,
} from "./report-entry";

/** A short Git commit, as the report page writes it. */
const COMMIT_PATTERN = /^[a-f\d]{7,40}$/;

const context = z.strictObject({
  page: z.enum(PAGE_TEMPLATES),
  locale: z.enum(SUPPORTED_LOCALES),
  build: z.union([z.literal(UNKNOWN_BUILD), z.string().regex(COMMIT_PATTERN)]),
  browser: z.enum(BROWSERS),
  browserMajor: z.int().min(0).max(MAX_BROWSER_MAJOR).nullable(),
  os: z.enum(SYSTEMS),
  viewport: z.enum(VIEWPORTS),
  signedIn: z.boolean(),
  errorDigest: z.string().regex(ERROR_DIGEST_PATTERN).nullable(),
  errorEventId: z.string().regex(ERROR_EVENT_ID_PATTERN).nullable(),
});

/** Checks an untrusted body; its output is a {@link BugReport}. */
export const bugReportSchema: z.ZodType<BugReport> = z
  .strictObject({
    reference: z.string().regex(REFERENCE_PATTERN),
    kind: z.enum(BUG_REPORT_KINDS),
    description: z.string().trim().min(1).max(MAX_DESCRIPTION_LENGTH),
    expected: z.string().max(MAX_EXPECTED_LENGTH).nullable(),
    deckId: z.string().regex(DECK_ID_PATTERN).nullable(),
    // A form opened before I-64 slice 9 was deployed does not send it.
    helpArticle: z.enum(HELP_SLUGS).nullable().default(null),
    context,
  })
  // An article is stored in place of the page, so it never hides another one.
  .refine(
    ({ helpArticle, context: { page } }) =>
      helpArticle === null || page === HELP_ARTICLE_PAGE
  );
