/**
 * The browser's calls to the report routes.
 *
 * Community context (client side). It is apart from `community-client.ts`,
 * which every public deck page loads at once: only the report dialog and the
 * moderators' queue need these.
 *
 * @module community/reports/report-client
 */
import { jsonInit, send } from "@/lib/community/community-request";
import {
  isReportQueueResponse,
  isReportReceipt,
  isReportsClosedResponse,
  type ReportDecision,
  type ReportQueueResponse,
  type ReportReceipt,
  type ReportRequest,
  type ReportsClosedResponse,
} from "./report-contract";

const QUEUE_URL = "/api/moderation/reports";

/**
 * Sends a report to the moderators.
 *
 * @throws CommunityApiError 401 signed out, 403 on the player's own item, 404
 *   for one that is gone or private, 429 sent too fast
 */
export function sendReport(report: ReportRequest): Promise<ReportReceipt> {
  return send({
    operation: "sendReport",
    url: "/api/reports",
    init: jsonInit("POST", report),
    guard: isReportReceipt,
  });
}

/**
 * Reads the moderators' queue.
 *
 * @throws CommunityApiError 403 for anyone but a moderator
 */
export function fetchReportQueue(): Promise<ReportQueueResponse> {
  return send({
    operation: "fetchReportQueue",
    url: QUEUE_URL,
    guard: isReportQueueResponse,
  });
}

/**
 * Closes the reports a moderator has read.
 *
 * @throws CommunityApiError 404 when none of them was waiting any more
 */
export function closeReportCase(
  reportIds: readonly string[],
  decision: ReportDecision
): Promise<ReportsClosedResponse> {
  return send({
    operation: "closeReportCase",
    url: QUEUE_URL,
    init: jsonInit("PATCH", { reportIds, status: decision }),
    guard: isReportsClosedResponse,
  });
}
