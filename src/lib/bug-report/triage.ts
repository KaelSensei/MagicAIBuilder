/**
 * What the team makes of a problem report: its state, the answer its sender
 * reads and the public GitHub issue that follows it (I-52 slice 5).
 *
 * Site context, pure. `released` comes with the release-note link (slice 8)
 * and `movedToBoard` with the request board (slice 9).
 *
 * @module bug-report/triage
 */

/** The states of a report, as stored. `new` is the state of one nobody has looked at. */
export const BUG_REPORT_STATUSES = [
  "new",
  "confirmed",
  "fixed",
  "notReproducible",
  "duplicate",
  "wontFix",
] as const;

/** One of {@link BUG_REPORT_STATUSES}. */
export type BugReportStatus = (typeof BUG_REPORT_STATUSES)[number];

/** The states in which the team still has something to do. */
const OPEN_STATUSES: ReadonlySet<BugReportStatus> = new Set([
  "new",
  "confirmed",
]);

/** The longest answer to a player. */
export const MAX_ANSWER_LENGTH = 1000;

/** What a moderator decides about a report. It is saved whole. */
export interface BugReportTriage {
  readonly status: BugReportStatus;
  /** What the sender reads; null for none. */
  readonly answer: string | null;
  /** The issue of the site's public repository that follows the report. */
  readonly issueNumber: number | null;
}

/** The triage a store holds. */
export interface StoredTriage extends BugReportTriage {
  /** When it last changed; null for a report nobody has looked at. */
  readonly triagedAt: Date | null;
}

/** The triage of a report nobody has looked at. */
export const UNTRIAGED: StoredTriage = {
  status: "new",
  answer: null,
  issueNumber: null,
  triagedAt: null,
};

/** Whether the team is done with a report in this state. */
export function isClosed(status: BugReportStatus): boolean {
  return !OPEN_STATUSES.has(status);
}

/** Whether a value is one of the {@link BUG_REPORT_STATUSES}. */
export function isBugReportStatus(
  value: string | null
): value is BugReportStatus {
  const statuses: readonly (string | null)[] = BUG_REPORT_STATUSES;
  return statuses.includes(value);
}

/** Whether two triages say the same. */
export function isSameTriage(a: BugReportTriage, b: BugReportTriage): boolean {
  return (
    a.status === b.status &&
    a.answer === b.answer &&
    a.issueNumber === b.issueNumber
  );
}
