/**
 * The handlers that let a player show that they are there with a passkey,
 * instead of their password or Google (I-61 requirement 2.2), built on the
 * ports their routes give them.
 *
 * Identity context, HTTP edge. The account and the session come from the cookie
 * only.
 *
 * | Answer | When                                                               |
 * | ------ | ------------------------------------------------------------------ |
 * | 200    | `options`: what to ask the browser; or the next ten minutes need no other proof |
 * | 400    | no JSON body, or an unknown field                                  |
 * | 401    | no session                                                         |
 * | 403    | `reason`: `refused`, whatever is wrong with the answer             |
 * | 404    | the account has no passkey                                         |
 * | 409    | `reason`: `not-recorded`, the session has no row to note it on     |
 * | 413    | a body over `MAX_BODY_BYTES`                                       |
 * | 429    | too many requests; `Retry-After` says when                         |
 * | 500    | the database did not answer; nothing was noted                     |
 * | 503    | passkeys are not offered here, or not yet                          |
 *
 * @module api/user/reauth/passkey/passkey-proof-handlers
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
} from "@/lib/api/route-kit";
import type { requireAuth } from "@/lib/auth/helpers";
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import {
  checkPasskey,
  startProof,
  type PasskeyCheckPorts,
} from "@/lib/auth/passkeys/check-passkey";
import type {
  SessionKey,
  SessionStore,
} from "@/lib/auth/session-registry/session-store";
import type { RateLimitDecision } from "@/lib/rate-limit";

/** What a browser answers takes 1 to 4 kB. */
const MAX_BODY_BYTES = 16_384;

const bodySchema = z.strictObject({ answer: z.unknown() });

/** What the handlers need of the app. */
export interface PasskeyProofPorts extends PasskeyCheckPorts {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: typeof requireAuth;
  /** Counts one request of the account. */
  readonly admit: (userId: string) => Promise<RateLimitDecision>;
  readonly sessions: Pick<SessionStore, "prove">;
  readonly placeOf: (request: Request, userId: string) => ChangePlace;
}

const notRecorded = () =>
  jsonError(409, "Sign out, then sign in again", { reason: "not-recorded" });

/** The session that asks, or the answer that refuses it. */
async function askingSession({
  requireAuth: authenticate,
  admit,
}: PasskeyProofPorts): Promise<SessionKey | NextResponse> {
  const { session, error } = await authenticate();
  if (error) return error;
  const { user, sid } = session;
  if (sid === undefined) return notRecorded();
  const limit = await admit(user.id);
  return limit.allowed
    ? { userId: user.id, sid }
    : rateLimitResponse(limit, "Too many requests about passkeys");
}

async function guarded(
  context: string,
  handle: () => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    return await handle();
  } catch (error) {
    logRouteFailure(error, context);
    return jsonError(500, "Could not confirm that this account is yours");
  }
}

/** @returns the `POST` handler that says what to ask the browser */
export function proofOptionsHandler(ports: PasskeyProofPorts) {
  return (): Promise<NextResponse> =>
    guarded("POST /api/user/reauth/passkey/options", async () => {
      const holder = await askingSession(ports);
      if (holder instanceof NextResponse) return holder;

      const start = await startProof(ports, holder);
      switch (start.status) {
        case "ready":
          return NextResponse.json({ options: start.options });
        case "no-passkey":
          return jsonError(404, "This account has no passkey");
        case "unavailable":
          return jsonError(503, "Passkeys are not available here");
        default: {
          const unhandled: never = start;
          return unhandled;
        }
      }
    });
}

/** @returns the `POST` handler that checks the answer and notes the proof */
export function passkeyProofHandler(ports: PasskeyProofPorts) {
  return (request: Request): Promise<NextResponse> =>
    guarded("POST /api/user/reauth/passkey", async () => {
      const holder = await askingSession(ports);
      if (holder instanceof NextResponse) return holder;
      const body = await readJsonBodyWithin(request, MAX_BODY_BYTES);
      if (!body.ok) return body.response;
      const parsed = bodySchema.safeParse(body.value);
      if (!parsed.success) return jsonError(400, "Invalid input");

      const owner = await checkPasskey(ports, {
        answer: parsed.data.answer,
        purpose: { kind: "passkey-proof", holder },
        placeOf: (userId) => ports.placeOf(request, userId),
      });
      if (owner === null) {
        return jsonError(403, "The passkey could not be checked", {
          reason: "refused",
        });
      }
      return (await ports.sessions.prove(holder, ports.now()))
        ? NextResponse.json({ success: true })
        : notRecorded();
    });
}
