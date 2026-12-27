/**
 * The moderators' queue: `/api/moderation/reports` (I-38 slice 8).
 *
 * GET — the reported items that wait, each with all its reports.
 * PATCH — close the reports of a case the moderator has read, all at once.
 *
 * HTTP only, behind `requireModerator`: 401 signed out, 403 for anyone else.
 * It takes no action on the item itself: hiding one, which closes its reports
 * with it, is `/api/moderation/decisions`.
 *
 * @module api/moderation/reports
 */
import { z } from "zod";
import { readJsonBody } from "@/lib/api/json-body";
import { jsonError, logRouteFailure } from "@/lib/api/route-kit";
import { requireModerator } from "@/lib/auth/require-moderator";
import {
  REPORT_DECISIONS,
  type ReportQueueResponse,
  type ReportsClosedResponse,
} from "@/lib/community/reports/report-contract";
import { reportPorts } from "@/lib/community/reports/report-server";
import {
  closeReports,
  readReportQueue,
} from "@/lib/community/reports/report-use-cases";

/** As many reports as the whole queue can hold (`prisma-report-store.ts`). */
const MAX_CLOSED_AT_ONCE = 500;

const DecisionSchema = z.object({
  reportIds: z.array(z.string().min(1)).min(1).max(MAX_CLOSED_AT_ONCE),
  status: z.enum(REPORT_DECISIONS),
});

/** The queue, the item that has waited longest first. */
export async function GET(): Promise<Response> {
  try {
    const authorization = await requireModerator();
    if (authorization.error) return authorization.error;

    const queue: ReportQueueResponse = {
      cases: await readReportQueue(authorization.moderatorId, reportPorts),
    };
    return Response.json(queue);
  } catch (error) {
    logRouteFailure(error, "GET /api/moderation/reports");
    return jsonError(500, "Failed to load reports");
  }
}

/**
 * Closes the reports given that still wait; 404 when none does, 403 when one is
 * about the moderator's own content.
 */
export async function PATCH(request: Request): Promise<Response> {
  try {
    const authorization = await requireModerator();
    if (authorization.error) return authorization.error;

    const body = await readJsonBody(request);
    if (!body.ok) return body.response;
    const parsed = DecisionSchema.safeParse(body.value);
    if (!parsed.success) return jsonError(400, "Invalid decision");

    const result = await closeReports(
      {
        reportIds: parsed.data.reportIds,
        decision: parsed.data.status,
        moderatorId: authorization.moderatorId,
      },
      reportPorts
    );
    if (result.kind === "own-content") {
      return jsonError(403, "You cannot decide about your own content");
    }
    if (result.count === 0) return jsonError(404, "Reports not found");
    const answer: ReportsClosedResponse = { closed: result.count };
    return Response.json(answer);
  } catch (error) {
    logRouteFailure(error, "PATCH /api/moderation/reports");
    return jsonError(500, "Failed to close reports");
  }
}
