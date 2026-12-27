/**
 * `POST /api/bug-reports`: a player tells the team about a problem, signed in
 * or out (I-52 slice 3).
 *
 * HTTP only: the limits, the session, the body's shape and the status of each
 * outcome. The rules are in `lib/bug-report/submit-bug-report.ts`. The client's
 * address is only the limiter's key: it is stored as an HMAC, never with the
 * report, and never logged. The `User-Agent` header is not read.
 *
 * @module api/bug-reports
 */
import { NextResponse } from "next/server";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
} from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { receiveBugReport } from "@/lib/bug-report/bug-report-server";
import { bugReportSchema } from "@/lib/bug-report/bug-report-schema";
import type { SubmitBugReportResult } from "@/lib/bug-report/submit-bug-report";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

/** Both texts at their longest, in the characters that take the most bytes. */
const MAX_BODY_BYTES = 32 * 1024;

const TOO_MANY = "Too many problem reports. Please try again later.";

/** POST /api/bug-reports — receive one problem report. */
export async function POST(request: Request): Promise<NextResponse> {
  const perAddress = await checkRateLimit(
    "bug-report-address",
    getClientIp(request)
  );
  if (!perAddress.allowed) return rateLimitResponse(perAddress, TOO_MANY);

  try {
    // A 401 is not an answer here: without a live account the report is anonymous.
    const { session } = await requireAuth();
    const viewerId = session?.user.id ?? null;
    if (viewerId !== null) {
      const perAccount = await checkRateLimit("bug-report-account", viewerId);
      if (!perAccount.allowed) return rateLimitResponse(perAccount, TOO_MANY);
    }

    const body = await readJsonBodyWithin(request, MAX_BODY_BYTES);
    if (!body.ok) return body.response;
    const parsed = bugReportSchema.safeParse(body.value);
    if (!parsed.success) return jsonError(400, "Invalid problem report");

    return answerTo(await receiveBugReport({ report: parsed.data, viewerId }));
  } catch (error) {
    logRouteFailure(error, "POST /api/bug-reports");
    return jsonError(500, "Failed to store the problem report");
  }
}

function answerTo(result: SubmitBugReportResult): NextResponse {
  switch (result.kind) {
    case "stored":
      return NextResponse.json(
        { reference: result.reference },
        { status: 201 }
      );
    case "already-stored":
      return NextResponse.json({ reference: result.reference });
    case "deck-unavailable":
      return jsonError(422, "Deck not available", { code: "deck_unavailable" });
    default: {
      const unhandled: never = result;
      return unhandled;
    }
  }
}
