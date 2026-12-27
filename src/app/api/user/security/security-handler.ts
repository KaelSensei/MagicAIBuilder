/**
 * The handler of `GET /api/user/security`, built on the ports the route gives
 * it, so its tests run the real use case on in-memory stores.
 *
 * Identity context, HTTP edge. The account comes from the session only.
 *
 * @module api/user/security/security-handler
 */
import { NextResponse } from "next/server";
import { jsonError, logRouteFailure } from "@/lib/api/route-kit";
import {
  readAccountSecurity,
  type AccountSecurityPorts,
} from "@/lib/auth/account-security/read-account-security";
import type { requireAuth } from "@/lib/auth/helpers";

/** What the handler needs of the app. */
export interface SecurityHandlerPorts extends AccountSecurityPorts {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: typeof requireAuth;
}

/** The test bypass signs a caller in without a session: none of the list is theirs. */
const NO_SESSION = "";

/** @returns the `GET` handler: 200, 401 for a guest, 500 when the database fails */
export function securityHandler(
  ports: SecurityHandlerPorts
): () => Promise<NextResponse> {
  return async () => {
    try {
      const auth = await ports.requireAuth();
      if (auth.error) return auth.error;

      const { user, sid = NO_SESSION } = auth.session;
      const security = await readAccountSecurity(ports, {
        userId: user.id,
        sid,
      });
      return NextResponse.json(security, {
        headers: { "Cache-Control": "private, no-store" },
      });
    } catch (error) {
      logRouteFailure(error, "GET /api/user/security");
      return jsonError(500, "Could not read the account's sessions");
    }
  };
}
