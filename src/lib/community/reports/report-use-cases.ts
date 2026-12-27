/**
 * Reporting a public item, and reading and closing what was reported.
 *
 * Community context, reports. `POST /api/reports` calls `fileReport`;
 * `/api/moderation/reports` calls the two others once `requireModerator` let
 * the caller in. The routes keep the HTTP concerns: session, parsing, limits
 * and statuses. The use cases know their ports only (ADR 0005).
 *
 * @module community/reports/report-use-cases
 */
import {
  reportReferenceOf,
  type CaseReport,
  type ReportCase,
  type ReportReason,
  type ReportReceipt,
  type ReportTarget,
} from "./report-contract";
import {
  targetKey,
  type PendingReport,
  type ReportClosing,
  type ReportStore,
  type ReportTargets,
} from "./report-ports";
import { canReport, isOwnContent } from "./report-rules";

/** The adapters the use cases run on; `report-server.ts` passes the real ones. */
export interface ReportPorts {
  readonly targets: ReportTargets;
  readonly reports: ReportStore;
}

/** One report to file, its body already parsed by the route. */
export interface FileReportCommand {
  /** The item as the browser named it; the server looks it up. */
  readonly target: ReportTarget;
  readonly reporterId: string;
  readonly reason: ReportReason;
  readonly explanation: string;
}

/**
 * - `filed`: the acknowledgement for the reporter;
 * - `not-found`: no such item, or one the reporter cannot see;
 * - `own-content`: the reporter wrote or owns it.
 */
export type FileReportResult =
  | { readonly kind: "filed"; readonly receipt: ReportReceipt }
  | { readonly kind: "not-found" }
  | { readonly kind: "own-content" };

/**
 * Files a player's report of an item they can see.
 *
 * A player keeps one report per item: sending again corrects it while it
 * waits, and changes nothing once a moderator closed it, so nobody can put an
 * item back in the queue after every dismissal.
 */
export async function fileReport(
  { target, reporterId, reason, explanation }: FileReportCommand,
  { targets, reports }: ReportPorts
): Promise<FileReportResult> {
  const found = await targets.find(target);
  if (!found) return { kind: "not-found" };

  const permission = canReport(found.facts, reporterId);
  switch (permission) {
    case "hidden":
      return { kind: "not-found" };
    case "own":
      return { kind: "own-content" };
    case "allowed": {
      const { id, status } = await reports.file({
        reporterId,
        target: found.target,
        reason,
        explanation,
      });
      return {
        kind: "filed",
        receipt: { status, reference: reportReferenceOf(id) },
      };
    }
    default: {
      const unreachable: never = permission;
      return unreachable;
    }
  }
}

function caseReportOf(report: PendingReport): CaseReport {
  return {
    id: report.id,
    reference: reportReferenceOf(report.id),
    reason: report.reason,
    explanation: report.explanation,
    createdAt: report.createdAt.toISOString(),
    reporter: report.reporter,
  };
}

/**
 * The moderators' queue: one case per item, with the item as it is now.
 *
 * @param moderatorId - the reader, who is told which items are their own
 */
export async function readReportQueue(
  moderatorId: string,
  { targets, reports }: ReportPorts
): Promise<readonly ReportCase[]> {
  const cases = await reports.pendingCases();
  const items = await targets.describe(cases.map(({ target }) => target));
  return cases.map(({ target, reportCount, reports: waiting }) => {
    const described = items.get(targetKey(target));
    return {
      target,
      item: described?.item ?? null,
      isOwn: isOwnContent(described?.authorId ?? null, moderatorId),
      reportCount,
      reports: waiting.map(caseReportOf),
    };
  });
}

/**
 * - `closed`: `count` of the reports were still waiting;
 * - `own-content`: one of them is about what the moderator wrote, so none was
 *   closed and another moderator has to decide.
 */
export type CloseReportsResult =
  | { readonly kind: "closed"; readonly count: number }
  | { readonly kind: "own-content" };

/**
 * Closes the reports a moderator has read. It takes the reports, not the item:
 * one that arrived meanwhile stays in the queue, unread.
 */
export async function closeReports(
  closing: ReportClosing,
  { targets, reports }: ReportPorts
): Promise<CloseReportsResult> {
  const reported = await reports.targetsOf(closing.reportIds);
  const items = await targets.describe(reported);
  const isTheirs = [...items.values()].some(({ authorId }) =>
    isOwnContent(authorId, closing.moderatorId)
  );
  if (isTheirs) return { kind: "own-content" };
  return { kind: "closed", count: await reports.close(closing) };
}
