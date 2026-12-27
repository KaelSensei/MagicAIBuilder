/**
 * The decisions about the caller's own content:
 * `/api/user/moderation-decisions` (I-38 requirement 3.3).
 *
 * GET — each decision with its statement of reasons, the latest first. It names
 * neither the moderator nor whoever sent a report. 401 signed out.
 *
 * @module api/user/moderation-decisions
 */
import { jsonError, logRouteFailure } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import type { DecisionStatementsResponse } from "@/lib/community/moderation/decision-contract";
import { decisionPorts } from "@/lib/community/moderation/decision-server";
import { readStatements } from "@/lib/community/moderation/decision-use-cases";

/** The caller's statements of reasons. */
export async function GET(): Promise<Response> {
  try {
    const authentication = await requireAuth();
    if (authentication.error) return authentication.error;

    const answer: DecisionStatementsResponse = {
      statements: await readStatements(
        authentication.session.user.id,
        decisionPorts
      ),
    };
    return Response.json(answer);
  } catch (error) {
    logRouteFailure(error, "GET /api/user/moderation-decisions");
    return jsonError(500, "Failed to load the decisions");
  }
}
