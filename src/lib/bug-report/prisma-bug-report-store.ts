/**
 * The problem reports in PostgreSQL (`BugReport`). The reference is the row's
 * id, so its primary key refuses a second copy of the same report.
 *
 * @module bug-report/prisma-bug-report-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { isUniqueViolation } from "@/lib/db/prisma-errors";
import type {
  BugReportStore,
  FiledBugReport,
  StoredBugReport,
} from "./bug-report-store";

type BugReportRow = Prisma.BugReportGetPayload<Record<string, never>>;

/** @param client - the application's Prisma client */
export function prismaBugReportStore(
  client: Pick<PrismaClient, "bugReport">
): BugReportStore {
  return {
    async add(filed) {
      try {
        await client.bugReport.create({
          data: rowOf(filed),
          select: { id: true },
        });
        return true;
      } catch (error) {
        if (isUniqueViolation(error)) return false;
        throw error;
      }
    },
    async newest(after, limit) {
      // One row more than the page tells whether older reports remain.
      const rows = await client.bugReport.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        ...(after === null ? {} : { cursor: { id: after }, skip: 1 }),
      });
      const page = rows.slice(0, limit);
      return {
        reports: page.map(storedReportOf),
        olderThan: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
      };
    },
  };
}

function rowOf({
  report,
  senderId,
}: FiledBugReport): Prisma.BugReportUncheckedCreateInput {
  // The account's id is the link; a second "signed in" column could disagree.
  const { signedIn: _linked, ...context } = report.context;
  return {
    id: report.reference,
    userId: senderId,
    kind: report.kind,
    description: report.description,
    expected: report.expected,
    deckId: report.deckId,
    ...context,
  };
}

function storedReportOf(row: BugReportRow): StoredBugReport {
  const { id, userId, createdAt, ...stored } = row;
  return {
    ...stored,
    reference: id,
    receivedAt: createdAt,
    fromAccount: userId !== null,
  };
}
