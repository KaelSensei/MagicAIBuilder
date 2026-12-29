/**
 * `POST /api/auth/passkey/options`: what the sign-in page asks the browser, so
 * that a visitor signs in with a passkey (I-61 requirement 3.2). The answer goes
 * to Auth.js's `passkey` provider (`lib/auth/config.ts`).
 *
 * Identity context. Public, and it takes nothing: no address, no cookie. The
 * answer is a random challenge and this site's name, the same for everybody, so
 * it tells nothing of who has an account.
 *
 * | Answer | When                                                          |
 * | ------ | ------------------------------------------------------------- |
 * | 200    | `options`                                                     |
 * | 429    | too many requests from this address                           |
 * | 500    | the database did not answer                                   |
 * | 503    | passkeys are not offered here (`relying-party.ts`), or not yet |
 *
 * @module api/auth/passkey/options
 */
import { NextResponse } from "next/server";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
} from "@/lib/api/route-kit";
import { startSignIn } from "@/lib/auth/passkeys/check-passkey";
import { passkeyPorts } from "@/lib/auth/passkeys/passkey-ports";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

/** POST /api/auth/passkey/options */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const limit = await checkRateLimit(
      "passkey-challenge",
      getClientIp(request)
    );
    if (!limit.allowed) {
      return rateLimitResponse(limit, "Too many sign-in attempts");
    }
    const start = await startSignIn(passkeyPorts);
    return start.status === "ready"
      ? NextResponse.json({ options: start.options })
      : jsonError(503, "Passkeys are not available here");
  } catch (error) {
    logRouteFailure(error, "POST /api/auth/passkey/options");
    return jsonError(500, "Could not start the sign-in");
  }
}
