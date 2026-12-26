/**
 * Reports of public content: `/api/reports` (I-38 requirements 2.1 to 2.5).
 *
 * POST — file the caller's private report of one item, or correct the one they
 * have waiting. A report a moderator closed is answered 200 and left as it is.
 * 429 past the limit per account.
 *
 * HTTP only. The body names the item by its kind and id; an address sent with
 * it is refused, because the server alone says where an item is. The rules are
 * in `fileReport` (`@/lib/community/reports/report-use-cases`).
 *
 * @module api/reports
 */
import type { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBody } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
} from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import {
  MAX_EXPLANATION_LENGTH,
  MAX_TARGET_ID_LENGTH,
  REPORT_REASONS,
  REPORT_TARGET_TYPES,
} from "@/lib/community/reports/report-contract";
import { reportPorts } from "@/lib/community/reports/report-server";
import {
  fileReport,
  type FileReportResult,
} from "@/lib/community/reports/report-use-cases";
import {
  SOCIAL_WRITE_WINDOW_MS,
  SOCIAL_WRITES_PER_PLAYER,
} from "@/lib/community/social-write-limits";
import { checkRateLimit } from "@/lib/rate-limit";

const ReportSchema = z.strictObject({
  target: z.strictObject({
    type: z.enum(REPORT_TARGET_TYPES),
    id: z.string().min(1).max(MAX_TARGET_ID_LENGTH),
  }),
  reason: z.enum(REPORT_REASONS),
  explanation: z.string().trim().min(1).max(MAX_EXPLANATION_LENGTH),
  goodFaith: z.literal(true),
});

/** 201 for a report now in the queue, 200 for one a moderator already closed. */
function reportResponse(result: FileReportResult): Response {
  switch (result.kind) {
    case "filed":
      return Response.json(result.receipt, {
        status: result.receipt.status === "pending" ? 201 : 200,
      });
    case "not-found":
      return jsonError(404, "Nothing to report here");
    case "own-content":
      return jsonError(403, "You cannot report your own content");
    default: {
      const unreachable: never = result;
      return unreachable;
    }
  }
}

/** The 429 of a player who reports too fast, or null. */
function refuseTooFast(reporterId: string): NextResponse | null {
  const budget = checkRateLimit(
    `community-report:${reporterId}`,
    SOCIAL_WRITES_PER_PLAYER.report,
    SOCIAL_WRITE_WINDOW_MS
  );
  return budget.allowed ? null : rateLimitResponse(budget, "Too many reports");
}

/** Files or corrects the caller's report. */
export async function POST(request: Request): Promise<Response> {
  try {
    const authentication = await requireAuth();
    if (authentication.error) return authentication.error;
    const reporterId = authentication.session.user.id;

    const refusal = refuseTooFast(reporterId);
    if (refusal) return refusal;

    const body = await readJsonBody(request);
    if (!body.ok) return body.response;
    const parsed = ReportSchema.safeParse(body.value);
    if (!parsed.success) return jsonError(400, "Invalid report");

    const { target, reason, explanation } = parsed.data;
    return reportResponse(
      await fileReport({ target, reporterId, reason, explanation }, reportPorts)
    );
  } catch (error) {
    logRouteFailure(error, "POST /api/reports");
    return jsonError(500, "Failed to submit report");
  }
}
