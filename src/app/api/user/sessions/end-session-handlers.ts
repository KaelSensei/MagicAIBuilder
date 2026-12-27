/**
 * The handlers that end a player's own sessions, built on the ports their
 * routes give them (I-61 requirement 1.6): one session, or all the others.
 *
 * Identity context, HTTP edge. The account comes from the session only, and
 * the session that asks is never ended: signing out does that.
 *
 * | Answer | When                                                                 |
 * | ------ | -------------------------------------------------------------------- |
 * | 200    | `ended`: how many sessions ended, refused from their next request    |
 * | 401    | no session                                                           |
 * | 403    | no proof in the last ten minutes; `reason` says which one to give    |
 * | 404    | one session: it is not one of the player's other live sessions       |
 * | 500    | the database did not answer; no session was ended                    |
 *
 * @module api/user/sessions/end-session-handlers
 */
import { NextResponse } from "next/server";
import {
  jsonError,
  logRouteFailure,
  type RouteParams,
} from "@/lib/api/route-kit";
import type { requireAuth } from "@/lib/auth/helpers";
import type { CredentialsStore } from "@/lib/auth/reauthentication/credentials-store";
import { recentProofRefusal } from "@/lib/auth/reauthentication/require-recent-proof";
import type {
  SessionKey,
  SessionStore,
} from "@/lib/auth/session-registry/session-store";

/** What the handlers need of the app. */
export interface EndSessionPorts {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: typeof requireAuth;
  readonly credentials: CredentialsStore;
  readonly sessions: Pick<SessionStore, "endOthers">;
  readonly now: () => Date;
}

/** What a row's id looks like. Anything else is no session, without a query. */
const ROW_ID = /^[a-z0-9-]{1,64}$/i;

/** The session that asks, once it may end others, or the answer that refuses. */
async function askingSession({
  requireAuth: authenticate,
  credentials,
}: EndSessionPorts): Promise<SessionKey | NextResponse> {
  const { session, error } = await authenticate();
  if (error) return error;
  const refusal = await recentProofRefusal(session, credentials);
  if (refusal) return refusal;

  const { user, sid } = session;
  // Without a name, no session could be spared.
  return sid === undefined
    ? jsonError(403, "Sign in again", { reason: "sign-in-again" })
    : { userId: user.id, sid };
}

/** @returns the `DELETE` handler of one session, named by its row's id */
export function endOneHandler(ports: EndSessionPorts) {
  return async (
    _request: Request,
    { params }: RouteParams<"id">
  ): Promise<NextResponse> => {
    try {
      const asking = await askingSession(ports);
      if (asking instanceof NextResponse) return asking;

      const { id } = await params;
      const ended = ROW_ID.test(id)
        ? await ports.sessions.endOthers(asking, ports.now(), id)
        : 0;
      // One answer for "no such session", "not yours" and "already over": the
      // difference would confirm that an id is somebody's.
      return ended === 0
        ? jsonError(404, "Session not found")
        : NextResponse.json({ ended });
    } catch (error) {
      logRouteFailure(error, "DELETE /api/user/sessions/:id");
      return jsonError(500, "Could not end the session");
    }
  };
}

/** @returns the `POST` handler that ends every session but the one that asks */
export function endOthersHandler(
  ports: EndSessionPorts
): () => Promise<NextResponse> {
  return async () => {
    try {
      const asking = await askingSession(ports);
      if (asking instanceof NextResponse) return asking;

      const ended = await ports.sessions.endOthers(asking, ports.now());
      return NextResponse.json({ ended });
    } catch (error) {
      logRouteFailure(error, "POST /api/user/sessions/revoke-others");
      return jsonError(500, "Could not end the other sessions");
    }
  };
}
