/**
 * The handler of `POST /api/user/reauth`, built on the ports the route gives
 * it, so its tests run the real use case on in-memory stores.
 *
 * Identity context, HTTP edge: it checks who calls and what they send, calls
 * one use case and maps its outcome. The account and the session come from the
 * cookie only.
 *
 * | Answer | When                                                                  |
 * | ------ | --------------------------------------------------------------------- |
 * | 200    | the next ten minutes need no other proof in this session              |
 * | 400    | no JSON body, an unknown field, or a password that is not text        |
 * | 401    | no session                                                            |
 * | 403    | `reason`: `password-required`, `wrong-password` or `sign-in-again`; with two-step on, `code-required`, `wrong-code` or `codes-unavailable` |
 * | 409    | `reason`: `not-recorded`, the password is right but the session has no row yet |
 * | 413    | a body over `MAX_BODY_BYTES`                                          |
 * | 429    | too many passwords or codes, sign-in's included; `Retry-After` says when |
 * | 500    | the database did not answer; nothing was noted                        |
 *
 * @module api/user/reauth/reauth-handler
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
import type { AttemptAdmission } from "@/lib/auth/password-attempt";
import {
  reauthenticate,
  type ReauthenticationOutcome,
  type ReauthenticationPorts,
} from "@/lib/auth/reauthentication/reauthenticate";
import type { CodeProof, CodeRefusal } from "@/lib/auth/two-step/code-refusal";

/** Far more than a password needs. */
const MAX_BODY_BYTES = 4_096;

const bodySchema = z.strictObject({
  password: z.string().optional(),
  code: z.string().max(100).optional(),
});

/** What the handler needs of the app. */
export interface ReauthHandlerPorts extends Omit<
  ReauthenticationPorts,
  "admitAttempt" | "codeRefusal"
> {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: typeof requireAuth;
  /** Counts one password attempt, with sign-in's counters, or refuses it. */
  readonly admitAttempt: (
    email: string,
    request: Request
  ) => Promise<AttemptAdmission>;
  /** Why the account's second step is not passed by this request, or null. */
  readonly codeRefusal: (
    proof: CodeProof,
    request: Request
  ) => Promise<CodeRefusal | null>;
}

/** @returns the `POST` handler */
export function reauthHandler(
  ports: ReauthHandlerPorts
): (request: Request) => Promise<NextResponse> {
  return async (request) => {
    try {
      const auth = await ports.requireAuth();
      if (auth.error) return auth.error;

      const body = await readJsonBodyWithin(request, MAX_BODY_BYTES);
      if (!body.ok) return body.response;
      const parsed = bodySchema.safeParse(body.value);
      if (!parsed.success) return jsonError(400, "Invalid input");

      const { user, sid, provenAt } = auth.session;
      const outcome = await reauthenticate(
        {
          ...ports,
          admitAttempt: (email) => ports.admitAttempt(email, request),
          codeRefusal: (proof) => ports.codeRefusal(proof, request),
        },
        { userId: user.id, sid, provenAt, ...parsed.data }
      );
      return answer(outcome);
    } catch (error) {
      logRouteFailure(error, "POST /api/user/reauth");
      return jsonError(500, "Could not confirm that this account is yours");
    }
  };
}

function answer(outcome: ReauthenticationOutcome): NextResponse {
  switch (outcome.status) {
    case "proven":
      return NextResponse.json({ success: true });
    case "too-many-attempts":
      return rateLimitResponse(outcome, "Too many attempts");
    case "not-recorded":
      return jsonError(409, "Sign out, then sign in again", {
        reason: outcome.status,
      });
    case "password-required":
    case "wrong-password":
    case "sign-in-again":
    case "code-required":
    case "wrong-code":
    case "codes-unavailable":
      return jsonError(403, "Confirm that this account is yours", {
        reason: outcome.status,
      });
    default: {
      const unhandled: never = outcome;
      return unhandled;
    }
  }
}
