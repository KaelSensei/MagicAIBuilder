/**
 * The handler of `DELETE /api/user/profile`, built on the ports the route
 * gives it, so its tests run the real use case on an in-memory store.
 *
 * Players context, HTTP edge: it checks who calls and what they send, calls
 * one use case and maps its outcome. The account comes from the session only.
 *
 * | Answer | When                                                                  |
 * | ------ | --------------------------------------------------------------------- |
 * | 200    | the account is deleted, and this browser signed out                   |
 * | 400    | no JSON body, or a password or a code that is not text                |
 * | 401    | no session, or its account is already gone                            |
 * | 403    | `reason`: `password-required`, `wrong-password` or `sign-in-again`; with two-step on, `code-required`, `wrong-code` or `codes-unavailable` |
 * | 413    | a body over `MAX_BODY_BYTES`                                          |
 * | 429    | too many passwords or codes, sign-in's included; `Retry-After` says when |
 * | 500    | the deletion failed                                                   |
 *
 * Every answer but 200 has changed nothing and keeps the session.
 *
 * @module api/user/profile/delete-account-handler
 */
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
} from "@/lib/api/route-kit";
import {
  deleteAccount,
  type AccountDeletionOutcome,
  type AccountDeletionPorts,
} from "@/lib/account-deletion/delete-account";
import type { AttemptAdmission } from "@/lib/auth/password-attempt";
import { expireSessionCookies } from "@/lib/auth/session-cookies";
import type { CodeProof, CodeRefusal } from "@/lib/auth/two-step/code-refusal";

const CONTEXT = "DELETE /api/user/profile";

/** Far more than a password needs. */
const MAX_BODY_BYTES = 4_096;

const bodySchema = z.object({
  password: z.string().optional(),
  code: z.string().max(100).optional(),
});

/** What the handler needs of the app. */
export interface DeleteAccountHandlerPorts extends Pick<
  AccountDeletionPorts,
  "store" | "passwordMatches" | "now"
> {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: () => Promise<
    | {
        readonly session: {
          readonly user: { readonly id: string };
          readonly provenAt?: number;
        };
        readonly error?: never;
      }
    | { readonly session?: never; readonly error: NextResponse }
  >;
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
  /** Drops the cached page of a share link whose deck is gone. */
  readonly closeShareLink: (token: string) => void;
}

/** @returns the `DELETE` handler */
export function deleteAccountHandler(
  ports: DeleteAccountHandlerPorts
): (request: NextRequest) => Promise<NextResponse> {
  return async (request) => {
    try {
      const auth = await ports.requireAuth();
      if (auth.error) return auth.error;

      const body = await readJsonBodyWithin(request, MAX_BODY_BYTES);
      if (!body.ok) return body.response;
      const parsed = bodySchema.safeParse(body.value);
      if (!parsed.success) return jsonError(400, "Invalid input");

      const { user, provenAt } = auth.session;
      const outcome = await deleteAccount(
        {
          ...ports,
          admitAttempt: (email) => ports.admitAttempt(email, request),
          codeRefusal: (proof) => ports.codeRefusal(proof, request),
        },
        { ...parsed.data, userId: user.id, provenAt }
      );
      return answer(outcome, request, ports);
    } catch (error) {
      logRouteFailure(error, CONTEXT);
      return jsonError(500, "Failed to delete account");
    }
  };
}

function answer(
  outcome: AccountDeletionOutcome,
  request: NextRequest,
  ports: DeleteAccountHandlerPorts
): NextResponse {
  switch (outcome.status) {
    case "deleted": {
      closeShareLinks(outcome.shareTokens, ports);
      const response = NextResponse.json({ success: true });
      expireSessionCookies(request, response);
      return response;
    }
    case "too-many-attempts":
      return rateLimitResponse(outcome, "Too many attempts");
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

/**
 * The account is gone by now, so a cache that fails to drop a page must not
 * turn the answer into a failure: the page expires by itself within a minute.
 */
function closeShareLinks(
  tokens: readonly string[],
  { closeShareLink }: DeleteAccountHandlerPorts
): void {
  try {
    tokens.forEach(closeShareLink);
  } catch (error) {
    logRouteFailure(error, CONTEXT);
  }
}
