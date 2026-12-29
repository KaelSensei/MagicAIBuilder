/**
 * What the problem reports need from storage (I-52 slices 3 and 5).
 *
 * `prisma-bug-report-store.ts` implements it over PostgreSQL and
 * `testing/in-memory-bug-report-store.ts` in memory; one contract suite runs
 * against both.
 *
 * @module bug-report/bug-report-store
 */
import type { BugReport } from "./bug-report";
import type { BugReportTriage, StoredTriage } from "./triage";

/** A report with who sent it, ready to store. */
export interface FiledBugReport {
  readonly report: BugReport;
  /** The sender's account, or null for an anonymous report. */
  readonly senderId: string | null;
}

/** A stored report, as its own sender reads it again. */
export interface SentBugReport extends StoredTriage {
  readonly reference: string;
  readonly receivedAt: Date;
  readonly kind: string;
  readonly description: string;
  readonly expected: string | null;
}

/**
 * A stored report, as a moderator reads it: whether an account sent it, never
 * which one. The facts are plain text, because a report outlives the page or
 * the browser list it was written against.
 */
export interface StoredBugReport extends SentBugReport {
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

/** Which reports a moderator lists: those that wait, or those the team is done with. */
export type BugReportView = "open" | "closed";

/** Which page of stored reports to read. */
export interface BugReportPageQuery {
  readonly view: BugReportView;
  /** The reference the page continues after, of any view; null for the newest. */
  readonly after: string | null;
  /** How many reports a page holds, at least 1. */
  readonly limit: number;
}

/** What a new triage depends on. */
export interface TriageState extends StoredTriage {
  readonly fromAccount: boolean;
  readonly closedAt: Date | null;
}

/** A triage to store, and the one it replaces. */
export interface TriageChange {
  readonly reference: string;
  readonly triage: BugReportTriage;
  readonly triagedAt: Date;
  readonly closedAt: Date | null;
  /** The `triagedAt` of the triage it replaces; null for a report nobody has looked at. */
  readonly replaces: Date | null;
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
  /** One page of a view. After a reference the store does not hold, nothing. */
  readonly newest: (query: BugReportPageQuery) => Promise<BugReportPage>;
  /** The newest reports of one account, and of no other. */
  readonly sentBy: (
    senderId: string,
    limit: number
  ) => Promise<readonly SentBugReport[]>;
  /** The triage of a report, or null when there is no such report. */
  readonly readTriage: (reference: string) => Promise<TriageState | null>;
  /**
   * Stores a triage whole, if the one it replaces is still there.
   *
   * @returns false when it is not, or the report is gone; nothing is changed
   */
  readonly saveTriage: (change: TriageChange) => Promise<boolean>;
}
