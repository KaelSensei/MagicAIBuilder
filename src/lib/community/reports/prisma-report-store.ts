/**
 * The `ReportStore` port over the `Report` table.
 *
 * Community context, reports. One report per reporter and item is the table's
 * unique key. Filing is an insert that does nothing on that key, then an
 * update filtered on `pending`: each is one statement, so two sends at once
 * never store two reports, and a moderator's decision made in between is never
 * undone.
 *
 * @module community/reports/prisma-report-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { playerLabelOf } from "./player-label";
import {
  isReportReason,
  isReportTargetType,
  REPORT_TARGET_TYPES,
  type ReportTarget,
} from "./report-contract";
import {
  targetKey,
  type PendingCase,
  type PendingReport,
  type ReportStore,
} from "./report-ports";

/** How many items a moderator reads at once, as the first queue did. */
const MAX_CASES = 50;

/** How many reports are read for them: an item reported by hundreds stays readable. */
const MAX_REPORTS = 500;

const PENDING = "pending";

const PENDING_REPORT = {
  id: true,
  targetType: true,
  targetId: true,
  reason: true,
  explanation: true,
  createdAt: true,
  reporter: { select: { name: true, username: true } },
} as const;

/** The stored kind and id as a target; a kind this version does not know is dropped. */
function targetOf(row: {
  readonly targetType: string;
  readonly targetId: string;
}): ReportTarget | null {
  return isReportTargetType(row.targetType)
    ? { type: row.targetType, id: row.targetId }
    : null;
}

/** A waiting report as `PENDING_REPORT` reads it. */
type PendingRow = Prisma.ReportGetPayload<{ select: typeof PENDING_REPORT }>;

/** One item with waiting reports, as the queue counts it. */
interface PendingGroup {
  readonly targetType: string;
  readonly targetId: string;
  readonly _count: { readonly _all: number };
}

/** The reports under their items, in the order of the items. */
function casesOf(
  groups: readonly PendingGroup[],
  rows: readonly PendingRow[]
): readonly PendingCase[] {
  const reportsByItem = new Map<string, PendingReport[]>();
  for (const row of rows) {
    const target = targetOf(row);
    if (!target) continue;
    const reports = reportsByItem.get(targetKey(target)) ?? [];
    reports.push({
      id: row.id,
      // A reason this version does not know still has to be read by someone.
      reason: isReportReason(row.reason) ? row.reason : "other",
      explanation: row.explanation,
      createdAt: row.createdAt,
      reporter: playerLabelOf(row.reporter),
    });
    reportsByItem.set(targetKey(target), reports);
  }
  return groups.flatMap((group) => {
    const target = targetOf(group);
    const reports = target && reportsByItem.get(targetKey(target));
    // None when they were closed between the two reads, or are past MAX_REPORTS.
    if (!target || !reports) return [];
    return [{ target, reports, reportCount: group._count._all }];
  });
}

/**
 * The report store over `client`.
 *
 * @param client - the Prisma client; the shared one in production
 */
export function prismaReportStore(
  client: Pick<PrismaClient, "report">
): ReportStore {
  return {
    async file({ reporterId, target, reason, explanation }) {
      const key = {
        reporterId,
        targetType: target.type,
        targetId: target.id,
      };
      const content = { reason, explanation, goodFaith: true };
      const created = await client.report.createMany({
        data: [{ ...key, ...content }],
        skipDuplicates: true,
      });
      if (created.count === 0) {
        await client.report.updateMany({
          where: { ...key, status: PENDING },
          data: content,
        });
      }
      const stored = await client.report.findUniqueOrThrow({
        where: { reporterId_targetType_targetId: key },
        select: { id: true, status: true },
      });
      return {
        id: stored.id,
        status: stored.status === PENDING ? "pending" : "closed",
      };
    },

    async pendingCases() {
      const groups = await client.report.groupBy({
        by: ["targetType", "targetId"],
        where: {
          status: PENDING,
          targetType: { in: [...REPORT_TARGET_TYPES] },
        },
        _count: { _all: true },
        _min: { createdAt: true },
        orderBy: { _min: { createdAt: "asc" } },
        take: MAX_CASES,
      });
      if (groups.length === 0) return [];
      const rows = await client.report.findMany({
        where: {
          status: PENDING,
          OR: groups.map(({ targetType, targetId }) => ({
            targetType,
            targetId,
          })),
        },
        orderBy: { createdAt: "asc" },
        take: MAX_REPORTS,
        select: PENDING_REPORT,
      });

      return casesOf(groups, rows);
    },

    async targetsOf(reportIds) {
      const rows = await client.report.findMany({
        where: { id: { in: [...reportIds] } },
        distinct: ["targetType", "targetId"],
        select: { targetType: true, targetId: true },
      });
      return rows.flatMap((row) => targetOf(row) ?? []);
    },

    async close({ reportIds, decision, moderatorId }) {
      const closed = await client.report.updateMany({
        where: { id: { in: [...reportIds] }, status: PENDING },
        data: {
          status: decision,
          reviewedById: moderatorId,
          reviewedAt: new Date(),
        },
      });
      return closed.count;
    },
  };
}
