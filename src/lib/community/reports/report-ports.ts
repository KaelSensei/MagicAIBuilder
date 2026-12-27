/**
 * What reporting an item and reading the moderators' queue need from the
 * outside: the reported items and the stored reports.
 *
 * Community context, reports. `prisma-report-targets.ts` and
 * `prisma-report-store.ts` implement them over Prisma, `report-server.ts`
 * wires them, and `testing/report-fakes.ts` stands in for both in tests
 * (ADR 0005).
 *
 * @module community/reports/report-ports
 */
import type {
  ReportDecision,
  ReportedItem,
  ReportReason,
  ReportTarget,
} from "./report-contract";
import type { ReportTargetFacts } from "./report-rules";

/** An item that exists, as it is stored, with what the rules read. */
export interface FoundTarget {
  /** The stored identity: a share link's token has become its deck's id. */
  readonly target: ReportTarget;
  readonly facts: ReportTargetFacts;
}

/** A stored item as a moderator reads it, and whose it is. */
export interface DescribedItem {
  readonly item: ReportedItem;
  /** The account that wrote or owns it; null when nobody does. Never sent out. */
  readonly authorId: string | null;
}

/** The items a report can be about. */
export interface ReportTargets {
  /**
   * Finds the item a reader named.
   *
   * @returns null when there is none: a wrong id, a rating with no written
   *   review, an account with no public profile, a share link turned off
   */
  find(named: ReportTarget): Promise<FoundTarget | null>;
  /**
   * Describes stored items for a moderator.
   *
   * @returns the items that still exist, by {@link targetKey}
   */
  describe(
    targets: readonly ReportTarget[]
  ): Promise<ReadonlyMap<string, DescribedItem>>;
}

/** The one string an item is keyed on. */
export function targetKey({ type, id }: ReportTarget): string {
  return `${type}:${id}`;
}

/** A report to store. */
export interface ReportDraft {
  readonly reporterId: string;
  readonly target: ReportTarget;
  readonly reason: ReportReason;
  readonly explanation: string;
}

/** Where the reporter's report of the item stands after {@link ReportStore.file}. */
export interface FiledReport {
  readonly id: string;
  readonly status: "pending" | "closed";
}

/** A waiting report, as stored. */
export interface PendingReport {
  readonly id: string;
  readonly reason: ReportReason;
  readonly explanation: string;
  readonly createdAt: Date;
  readonly reporter: string | null;
}

/** The waiting reports of one item, oldest first. */
export interface PendingCase {
  readonly target: ReportTarget;
  readonly reportCount: number;
  readonly reports: readonly PendingReport[];
}

/** A moderator's decision about the reports they have read. */
export interface ReportClosing {
  readonly reportIds: readonly string[];
  readonly decision: ReportDecision;
  readonly moderatorId: string;
}

/**
 * The stored reports, one per reporter and item.
 *
 * Every method rejects with the store's own error when the store fails.
 */
export interface ReportStore {
  /**
   * Stores the report, or replaces the reason and the explanation of the
   * reporter's earlier one while it waits. One a moderator closed is left as
   * it was closed, even when that happens during the call.
   */
  file(draft: ReportDraft): Promise<FiledReport>;
  /**
   * The items with waiting reports, the one that has waited longest first, up
   * to a bound the store chooses.
   */
  pendingCases(): Promise<readonly PendingCase[]>;
  /** The items the given reports are about, each once. */
  targetsOf(reportIds: readonly string[]): Promise<readonly ReportTarget[]>;
  /**
   * Closes those of the reports that still wait, in one statement, and records
   * who did it and when.
   *
   * @returns how many it closed
   */
  close(closing: ReportClosing): Promise<number>;
}
