/**
 * The problem reports in PostgreSQL (`BugReport`). The reference is the row's
 * id, so its primary key refuses a second copy of the same report.
 *
 * @module bug-report/prisma-bug-report-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { isUniqueViolation } from "@/lib/db/prisma-errors";
import { storedPageOf } from "./bug-report";
import type {
  BugReportStore,
  FiledBugReport,
  SentBugReport,
  StoredBugReport,
} from "./bug-report-store";
import { isBugReportStatus, type StoredTriage } from "./triage";

type BugReportRow = Prisma.BugReportGetPayload<Record<string, never>>;

const NEWEST_FIRST = [
  { createdAt: "desc" },
  { id: "desc" },
] satisfies Prisma.BugReportOrderByWithRelationInput[];

const TRIAGE = {
  status: true,
  answer: true,
  githubIssueNumber: true,
  triagedAt: true,
} as const satisfies Prisma.BugReportSelect;

/** What a sender reads again of their report: their words, and the team's answer. */
const SENT = {
  ...TRIAGE,
  id: true,
  createdAt: true,
  kind: true,
  description: true,
  expected: true,
} as const satisfies Prisma.BugReportSelect;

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
    async newest({ view, after, limit }) {
      const older = after === null ? {} : await olderThan(client, after);
      if (older === null) return { reports: [], olderThan: null };
      // One row more than the page tells whether older reports remain.
      const rows = await client.bugReport.findMany({
        where: { closedAt: view === "open" ? null : { not: null }, ...older },
        orderBy: NEWEST_FIRST,
        take: limit + 1,
      });
      const page = rows.slice(0, limit);
      return {
        reports: page.map(storedReportOf),
        olderThan: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
      };
    },
    async sentBy(senderId, limit) {
      const rows = await client.bugReport.findMany({
        where: { userId: senderId },
        orderBy: NEWEST_FIRST,
        take: limit,
        select: SENT,
      });
      return rows.map(sentReportOf);
    },
    async readTriage(reference) {
      const row = await client.bugReport.findUnique({
        where: { id: reference },
        select: { ...TRIAGE, userId: true, closedAt: true },
      });
      return (
        row && {
          ...triageOf(row),
          fromAccount: row.userId !== null,
          closedAt: row.closedAt,
        }
      );
    },
    async saveTriage({ reference, triage, triagedAt, closedAt, replaces }) {
      const { issueNumber, ...said } = triage;
      const { count } = await client.bugReport.updateMany({
        where: { id: reference, triagedAt: replaces },
        data: {
          ...said,
          githubIssueNumber: issueNumber,
          triagedAt,
          closedAt,
        },
      });
      return count === 1;
    },
  };
}

/**
 * The reports before one, whatever view that one is in: a report closed while
 * its moderator reads the next page must not hide another. Null when there is
 * no such report.
 */
async function olderThan(
  client: Pick<PrismaClient, "bugReport">,
  reference: string
): Promise<Prisma.BugReportWhereInput | null> {
  const last = await client.bugReport.findUnique({
    where: { id: reference },
    select: { createdAt: true },
  });
  return (
    last && {
      OR: [
        { createdAt: { lt: last.createdAt } },
        { createdAt: last.createdAt, id: { lt: reference } },
      ],
    }
  );
}

function rowOf({
  report,
  senderId,
}: FiledBugReport): Prisma.BugReportUncheckedCreateInput {
  // The account's id is the link; a second "signed in" column could disagree.
  const { signedIn: _linked, page: _template, ...context } = report.context;
  return {
    id: report.reference,
    userId: senderId,
    kind: report.kind,
    description: report.description,
    expected: report.expected,
    deckId: report.deckId,
    page: storedPageOf(report),
    ...context,
  };
}

function storedReportOf(row: BugReportRow): StoredBugReport {
  return {
    ...sentReportOf(row),
    deckId: row.deckId,
    fromAccount: row.userId !== null,
    page: row.page,
    locale: row.locale,
    build: row.build,
    browser: row.browser,
    browserMajor: row.browserMajor,
    os: row.os,
    viewport: row.viewport,
    errorDigest: row.errorDigest,
    errorEventId: row.errorEventId,
  };
}

function sentReportOf(
  row: Prisma.BugReportGetPayload<{ select: typeof SENT }>
): SentBugReport {
  return {
    ...triageOf(row),
    reference: row.id,
    receivedAt: row.createdAt,
    kind: row.kind,
    description: row.description,
    expected: row.expected,
  };
}

/** A state this version does not know, stored by a later one, reads as "new". */
function triageOf(
  row: Prisma.BugReportGetPayload<{ select: typeof TRIAGE }>
): StoredTriage {
  return {
    status: isBugReportStatus(row.status) ? row.status : "new",
    answer: row.answer,
    issueNumber: row.githubIssueNumber,
    triagedAt: row.triagedAt,
  };
}
