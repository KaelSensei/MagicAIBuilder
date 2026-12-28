/**
 * The handler of `PUT /api/user/password`, built on the ports the route gives
 * it, so its tests run the real use case on in-memory stores.
 *
 * Identity context, HTTP edge: it checks who calls and what they send, calls
 * one use case and maps its outcome. The account and the session come from the
 * cookie only. No answer is stored by a cache.
 *
 * | Answer | When                                                                  |
 * | ------ | --------------------------------------------------------------------- |
 * | 200    | the password is changed; `ended`: how many other sessions ended       |
 * | 400    | no JSON body, a missing or unknown field, or a new password that is not 12 to 128 characters |
 * | 401    | no session                                                            |
 * | 403    | `reason`: `wrong-password`, `no-password` (a Google account) or `sign-in-again`; with two-step on, `code-required`, `wrong-code` or `codes-unavailable` |
 * | 409    | `reason`: `changed-meanwhile`, the stored password is no longer the one checked |
 * | 413    | a body over `MAX_BODY_BYTES`                                          |
 * | 422    | `reason`: `leaked-password`, the new password is known from a public leak |
 * | 429    | too many passwords or codes, sign-in's included; `Retry-After` says when |
 * | 500    | the database did not answer                                           |
 *
 * Any answer but 200 leaves the password, the sessions and the log as they
 * were. The one doubt is a 500 for a connection lost as the change was
 * committed.
 *
 * @module api/user/password/password-handler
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
  changePassword,
  type PasswordChangeOutcome,
  type PasswordChangePorts,
} from "@/lib/auth/password-change/change-password";
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import type { CodeProof, CodeRefusal } from "@/lib/auth/two-step/code-refusal";
import { hasNewPasswordLength } from "@/lib/auth/password-policy";

/** Two passwords of 128 characters, four bytes each at most, take a quarter of it. */
const MAX_BODY_BYTES = 4_096;

const bodySchema = z.strictObject({
  // No rule on its length: passwords from before the rule are shorter.
  currentPassword: z.string(),
  newPassword: z.string().refine(hasNewPasswordLength),
  code: z.string().max(100).optional(),
  endOtherSessions: z.boolean(),
});

/** What the handler needs of the app. */
export interface PasswordHandlerPorts extends Omit<
  PasswordChangePorts,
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
  /** Where the request comes from, for the security log. */
  readonly placeOf: (request: Request, userId: string) => ChangePlace;
}

/** @returns the `PUT` handler */
export function passwordHandler(
  ports: PasswordHandlerPorts
): (request: Request) => Promise<NextResponse> {
  return async (request) => {
    const response = await respond(ports, request).catch((error: unknown) => {
      logRouteFailure(error, "PUT /api/user/password");
      return jsonError(500, "Could not change the password");
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };
}

async function respond(
  ports: PasswordHandlerPorts,
  request: Request
): Promise<NextResponse> {
  const auth = await ports.requireAuth();
  if (auth.error) return auth.error;

  const body = await readJsonBodyWithin(request, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  const parsed = bodySchema.safeParse(body.value);
  if (!parsed.success) return jsonError(400, "Invalid input");

  const { user, sid, provenAt } = auth.session;
  // Without a name, this session could not be spared.
  if (sid === undefined) return answer({ status: "sign-in-again" });
  const outcome = await changePassword(
    {
      ...ports,
      admitAttempt: (email) => ports.admitAttempt(email, request),
      codeRefusal: (proof) => ports.codeRefusal(proof, request),
    },
    {
      ...parsed.data,
      userId: user.id,
      sid,
      provenAt,
      place: ports.placeOf(request, user.id),
    }
  );
  return answer(outcome);
}

function answer(outcome: PasswordChangeOutcome): NextResponse {
  switch (outcome.status) {
    case "changed":
      return NextResponse.json({ ended: outcome.ended });
    case "too-many-attempts":
      return rateLimitResponse(outcome, "Too many attempts");
    case "changed-meanwhile":
      return jsonError(409, "The password changed in the meantime", {
        reason: outcome.status,
      });
    case "leaked-password":
      return jsonError(422, "This password is known from a public leak", {
        reason: outcome.status,
      });
    case "no-password":
      return jsonError(403, "This account has no password", {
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
