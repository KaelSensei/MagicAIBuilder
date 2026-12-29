/**
 * The problem reports wired over the shared Prisma client: what the routes,
 * the moderators' list and Settings → My reports import.
 *
 * Site context, composition root. `server-only`: a client import of it fails
 * the build.
 *
 * @module bug-report/bug-report-server
 */
import "server-only";
import { prismaDeckFactsReader } from "@/lib/community/prisma-deck-facts-reader";
import { prisma } from "@/lib/db/prisma";
import type {
  BugReportPage,
  BugReportView,
  SentBugReport,
} from "./bug-report-store";
import { prismaBugReportStore } from "./prisma-bug-report-store";
import {
  submitBugReport,
  type SubmitBugReportCommand,
  type SubmitBugReportResult,
} from "./submit-bug-report";
import {
  triageBugReport,
  type TriageBugReportCommand,
  type TriageBugReportResult,
} from "./triage-bug-report";

const reports = prismaBugReportStore(prisma);
const decks = prismaDeckFactsReader(prisma);

/** How many reports a moderator reads at once. */
const REPORTS_PER_PAGE = 50;

/** How many of their own reports a player reads; the account archive has them all. */
export const SENT_REPORTS_SHOWN = 50;

/** Receives a report; see {@link submitBugReport}. */
export function receiveBugReport(
  command: SubmitBugReportCommand
): Promise<SubmitBugReportResult> {
  return submitBugReport(command, { reports, decks });
}

/**
 * The stored reports of a view, newest first.
 *
 * @param after - the reference to continue after, or null for the newest
 */
export function readBugReports(
  view: BugReportView,
  after: string | null
): Promise<BugReportPage> {
  return reports.newest({ view, after, limit: REPORTS_PER_PAGE });
}

/** The newest reports an account sent, at most {@link SENT_REPORTS_SHOWN}. */
export function readSentBugReports(
  senderId: string
): Promise<readonly SentBugReport[]> {
  return reports.sentBy(senderId, SENT_REPORTS_SHOWN);
}

/** Saves a moderator's decision; see {@link triageBugReport}. */
export function saveBugReportTriage(
  command: TriageBugReportCommand
): Promise<TriageBugReportResult> {
  return triageBugReport(command, { reports, now: () => new Date() });
}
