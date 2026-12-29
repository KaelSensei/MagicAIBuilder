/**
 * A problem report: what a player tells the team about a bug, wrong card or
 * rules data, or an idea, and the short list of facts sent with it (I-52
 * requirements 2.3 and 3.1).
 *
 * Site context, pure. Not the report of a deck, a comment or a player, which
 * goes to moderation (`lib/community/deck-report-use-cases.ts`).
 *
 * @module bug-report/bug-report
 */
import type { SupportedLocale } from "@/i18n/routing";
import { randomIntBelow } from "@/lib/crypto-random";
import { helpArticlePath, type HelpSlug } from "@/lib/help/help-paths";
import type { DeviceSummary } from "./device-summary";
import type { PageTemplate } from "./page-template";
import { scrubFreeText } from "./scrub-free-text";

/** What a report is about: a bug, wrong card or rules data, or a suggestion. */
export const BUG_REPORT_KINDS = ["bug", "data", "suggestion"] as const;

/** One of {@link BUG_REPORT_KINDS}. */
export type BugReportKind = (typeof BUG_REPORT_KINDS)[number];

/** The longest "What went wrong?" (I-52 requirement 2.3). */
export const MAX_DESCRIPTION_LENGTH = 2000;

/** The longest "What did you expect?" (I-52 requirement 2.3). */
export const MAX_EXPECTED_LENGTH = 1000;

/** The build a report names when the deployment does not say its commit. */
export const UNKNOWN_BUILD = "unknown";

/** Every fact attached to a report. Nothing outside this list is accepted. */
export interface BugReportContext extends DeviceSummary {
  readonly page: PageTemplate;
  readonly locale: SupportedLocale;
  /** The short commit of the code the page ran, or {@link UNKNOWN_BUILD}. */
  readonly build: string;
  /** Whether the report is linked to the sender's account, by its id only. */
  readonly signedIn: boolean;
  /** The reference shown on the error page the form opened from. */
  readonly errorDigest: string | null;
  /** The event Sentry stored for that error. */
  readonly errorEventId: string | null;
}

/** A report as the browser sends it, and as "What will be sent" lists it. */
export interface BugReport {
  /** The sender's reference; it also identifies the stored report. */
  readonly reference: string;
  readonly kind: BugReportKind;
  readonly description: string;
  readonly expected: string | null;
  /** The deck the player ticked the box for; null without their consent. */
  readonly deckId: string | null;
  /** The help article the player came from; null from any other page. */
  readonly helpArticle: HelpSlug | null;
  readonly context: BugReportContext;
}

/** What the player filled in. */
export interface BugReportDraft {
  readonly kind: BugReportKind;
  readonly description: string;
  readonly expected: string;
}

/** No 0, O, 1, I or L: a reference is read aloud and typed again. */
const REFERENCE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const REFERENCE_HALF = 5;

/** The shape of a reference: two groups of five, such as `K7QF2-9XMPT`. */
export const REFERENCE_PATTERN = new RegExp(
  `^[${REFERENCE_ALPHABET}]{${REFERENCE_HALF}}-[${REFERENCE_ALPHABET}]{${REFERENCE_HALF}}$`
);

/**
 * A new reference. The browser draws it, so a report sent again after a lost
 * answer is recognised instead of stored twice. With 31^10 of them, two
 * reports do not meet by chance.
 */
export function newReference(): string {
  const half = () =>
    Array.from({ length: REFERENCE_HALF }, () =>
      REFERENCE_ALPHABET.charAt(randomIntBelow(REFERENCE_ALPHABET.length))
    ).join("");
  return `${half()}-${half()}`;
}

/**
 * The report without what its texts must not hold (`scrubFreeText`), and with
 * no blank text. A mark can be longer than what it replaces, hence the cut.
 */
export function cleanBugReport(report: BugReport): BugReport {
  const expected = cleanText(report.expected ?? "", MAX_EXPECTED_LENGTH);
  return {
    ...report,
    description: cleanText(report.description, MAX_DESCRIPTION_LENGTH),
    expected: expected === "" ? null : expected,
  };
}

function cleanText(text: string, maxLength: number): string {
  return scrubFreeText(text).trim().slice(0, maxLength);
}

/**
 * The page a report is stored with: its template, except for a help article.
 * That address is the same for every reader, so a moderator reads which article
 * did not help (I-64 requirement 7.1).
 */
export function storedPageOf({ helpArticle, context }: BugReport): string {
  return helpArticle === null ? context.page : helpArticlePath(helpArticle);
}

/** The report the form sends: the draft cleaned, with its context. */
export function composeBugReport(
  draft: BugReportDraft,
  attached: Pick<BugReport, "reference" | "deckId" | "helpArticle" | "context">
): BugReport {
  return cleanBugReport({ ...draft, ...attached });
}
