/**
 * `PATCH /api/moderation/bug-reports`: a moderator saves the state of a problem
 * report, the answer its sender reads and the issue that follows it (I-52
 * slice 5).
 *
 * HTTP only, behind `requireModerator`: 401 signed out, 403 for anyone else.
 * The rules are in `lib/bug-report/triage-bug-report.ts`. It calls no other
 * site: the moderator creates the GitHub issue by hand.
 *
 * @module api/moderation/bug-reports
 */
import { NextResponse } from "next/server";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import { jsonError, logRouteFailure } from "@/lib/api/route-kit";
import { requireModerator } from "@/lib/auth/require-moderator";
import { saveBugReportTriage } from "@/lib/bug-report/bug-report-server";
import type { TriageBugReportResult } from "@/lib/bug-report/triage-bug-report";
import { triageSchema } from "@/lib/bug-report/triage-schema";

/** The longest answer, in the characters that take the most bytes, and the rest. */
const MAX_BODY_BYTES = 16 * 1024;

/** PATCH /api/moderation/bug-reports — save one report's triage, whole. */
export async function PATCH(request: Request): Promise<NextResponse> {
  try {
    const authorization = await requireModerator();
    if (authorization.error) return authorization.error;

    const body = await readJsonBodyWithin(request, MAX_BODY_BYTES);
    if (!body.ok) return body.response;
    const parsed = triageSchema.safeParse(body.value);
    if (!parsed.success) return jsonError(400, "Invalid triage");

    const { reference, seenAt, ...triage } = parsed.data;
    return answerTo(await saveBugReportTriage({ reference, triage, seenAt }));
  } catch (error) {
    logRouteFailure(error, "PATCH /api/moderation/bug-reports");
    return jsonError(500, "Failed to save the triage");
  }
}

function answerTo(result: TriageBugReportResult): NextResponse {
  switch (result.kind) {
    case "saved":
      return NextResponse.json(
        { saved: true },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    case "not-found":
      return jsonError(404, "Problem report not found");
    case "changed-meanwhile":
      return jsonError(409, "The report changed since it was read");
    case "nobody-to-answer":
      return jsonError(422, "An anonymous report cannot be answered");
    default: {
      const unhandled: never = result;
      return unhandled;
    }
  }
}
