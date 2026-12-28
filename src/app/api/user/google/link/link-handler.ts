/**
 * The handler that starts linking Google to the signed-in account, built on the
 * ports its route gives it (I-61 requirement 10.1). What Google answers comes
 * back through `/api/auth/callback/google` (`link-google.ts`).
 *
 * Identity context, HTTP edge. The account and the session come from the cookie
 * only.
 *
 * | Answer | When                                                                |
 * | ------ | ------------------------------------------------------------------- |
 * | 200    | `url`: Google's page, to send the browser to                        |
 * | 401    | no session                                                          |
 * | 403    | no proof in the last ten minutes; `reason` says which one to give   |
 * | 429    | too many requests; `Retry-After` says when                          |
 * | 500    | Google or the database did not answer; nothing was written          |
 * | 503    | Google is not configured, or the challenges have no table yet       |
 *
 * @module api/user/google/link/link-handler
 */
import { NextResponse } from "next/server";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
} from "@/lib/api/route-kit";
import {
  startGoogleLink,
  type LinkStartPorts,
} from "@/lib/auth/google-link/link-google";
import type { requireAuth } from "@/lib/auth/helpers";
import {
  recentProofRefusal,
  type ProofSources,
} from "@/lib/auth/reauthentication/require-recent-proof";
import type { RateLimitDecision } from "@/lib/rate-limit";

/** What the handler needs of the app. */
export interface LinkGooglePorts extends LinkStartPorts {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: typeof requireAuth;
  /** Counts one request of the account. */
  readonly admit: (userId: string) => Promise<RateLimitDecision>;
  readonly proof: ProofSources;
}

/** @returns the `POST` handler */
export function linkGoogleHandler(ports: LinkGooglePorts) {
  return async (): Promise<NextResponse> => {
    try {
      const { session, error } = await ports.requireAuth();
      if (error) return error;
      const { user, sid } = session;
      // Only the test bypass has no name: no link could be bound to it.
      if (sid === undefined) {
        return jsonError(403, "Sign in again", { reason: "sign-in-again" });
      }
      const refusal = await recentProofRefusal(session, ports.proof);
      if (refusal) return refusal;
      const limit = await ports.admit(user.id);
      if (!limit.allowed) {
        return rateLimitResponse(limit, "Too many requests to link Google");
      }

      const start = await startGoogleLink(ports, { userId: user.id, sid });
      return start.status === "ready"
        ? NextResponse.json({ url: start.url })
        : jsonError(503, "Google cannot be linked here");
    } catch (error) {
      logRouteFailure(error, "POST /api/user/google/link");
      return jsonError(500, "Could not start linking Google");
    }
  };
}
