/**
 * The problem reports wired over the shared Prisma client: what
 * `POST /api/bug-reports` and the moderators' list import.
 *
 * Site context, composition root. `server-only`: a client import of it fails
 * the build.
 *
 * @module bug-report/bug-report-server
 */
import "server-only";
import { prismaDeckFactsReader } from "@/lib/community/prisma-deck-facts-reader";
import { prisma } from "@/lib/db/prisma";
import type { BugReportPage } from "./bug-report-store";
import { prismaBugReportStore } from "./prisma-bug-report-store";
import {
  submitBugReport,
  type SubmitBugReportCommand,
  type SubmitBugReportResult,
} from "./submit-bug-report";

const reports = prismaBugReportStore(prisma);
const decks = prismaDeckFactsReader(prisma);

/** How many reports a moderator reads at once. */
const REPORTS_PER_PAGE = 50;

/** Receives a report; see {@link submitBugReport}. */
export function receiveBugReport(
  command: SubmitBugReportCommand
): Promise<SubmitBugReportResult> {
  return submitBugReport(command, { reports, decks });
}

/**
 * The stored reports, newest first.
 *
 * @param after - the reference to continue after, or null for the newest
 */
export function readBugReports(after: string | null): Promise<BugReportPage> {
  return reports.newest(after, REPORTS_PER_PAGE);
}
