/**
 * What the problem reports need from storage (I-52 slice 3).
 *
 * `prisma-bug-report-store.ts` implements it over PostgreSQL and
 * `testing/in-memory-bug-report-store.ts` in memory; one contract suite runs
 * against both.
 *
 * @module bug-report/bug-report-store
 */
import type { BugReport } from "./bug-report";

/** A report with who sent it, ready to store. */
export interface FiledBugReport {
  readonly report: BugReport;
  /** The sender's account, or null for an anonymous report. */
  readonly senderId: string | null;
}

/**
 * A stored report, as a moderator reads it: whether an account sent it, never
 * which one. The facts are plain text, because a report outlives the page or
 * the browser list it was written against.
 */
export interface StoredBugReport {
  readonly reference: string;
  readonly receivedAt: Date;
  readonly kind: string;
  readonly description: string;
  readonly expected: string | null;
  readonly deckId: string | null;
  readonly fromAccount: boolean;
  readonly page: string;
  readonly locale: string;
  readonly build: string;
  readonly browser: string;
  readonly browserMajor: number | null;
  readonly os: string;
  readonly viewport: string;
  readonly errorDigest: string | null;
  readonly errorEventId: string | null;
}

/** One page of stored reports, newest first. */
export interface BugReportPage {
  readonly reports: readonly StoredBugReport[];
  /** The reference to continue after, or null on the last page. */
  readonly olderThan: string | null;
}

/** The stored problem reports. Each method rejects when the store fails. */
export interface BugReportStore {
  /**
   * Stores a report unless one with the same reference is there.
   *
   * @returns false when the reference is taken; the stored report is unchanged
   */
  readonly add: (filed: FiledBugReport) => Promise<boolean>;
  /**
   * @param after - the reference the page continues after; null for the newest
   * @param limit - how many reports a page holds, at least 1
   */
  readonly newest: (
    after: string | null,
    limit: number
  ) => Promise<BugReportPage>;
}
