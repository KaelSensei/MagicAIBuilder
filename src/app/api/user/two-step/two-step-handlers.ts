/**
 * The handlers of a player's two-step sign-in, built on the ports their routes
 * give them, so their tests run the real use cases on in-memory stores (I-61
 * requirements 4.2 to 4.5).
 *
 * Identity context, HTTP edge. The account and the session come from the cookie
 * only. No answer is ever cached: some hold a secret, shown once.
 *
 * | Answer | When                                                                  |
 * | ------ | --------------------------------------------------------------------- |
 * | 200    | `key` and `qr`: the app to add; `recoveryCodes`; `ended`: how many sessions did |
 * | 400    | the body does not have the right shape                                |
 * | 401    | no session                                                            |
 * | 403    | `reason`: which proof to give, or why the one given is not right      |
 * | 409    | `reason`: `already-on`, `not-on` or `start-again`                     |
 * | 413    | a body over `MAX_BODY_BYTES`                                          |
 * | 422    | `reason`: `wrong-code`, the first code of the app is not right        |
 * | 429    | too many requests or codes; `Retry-After` says when                   |
 * | 500    | the database did not answer; nothing was written                      |
 * | 503    | two-step is not offered here: no key, or not yet the tables           |
 *
 * @module api/user/two-step/two-step-handlers
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
} from "@/lib/api/route-kit";
import type { AttemptAdmission } from "@/lib/auth/attempt-counters";
import type { AuthenticatedSession, requireAuth } from "@/lib/auth/helpers";
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import {
  recentProofRefusal,
  type ProofSources,
} from "@/lib/auth/reauthentication/require-recent-proof";
import type { SessionKey } from "@/lib/auth/session-registry/session-store";
import type { CodeProof, CodeRefusal } from "@/lib/auth/two-step/code-refusal";
import {
  confirmEnrolment,
  renewRecoveryCodes,
  startEnrolment,
  type TwoStepPorts,
} from "@/lib/auth/two-step/manage-two-step";
import { turnOffTwoStep } from "@/lib/auth/two-step/turn-off";
import { qrCode } from "@/lib/qr/qr-code";
import type { RateLimitDecision } from "@/lib/rate-limit";

/** What a passkey answers takes 1 to 4 kB, post-quantum keys included. */
const MAX_BODY_BYTES = 16_384;
/** Longer than any code, spaces included. */
const codeSchema = z.string().max(100);

const confirmSchema = z.strictObject({
  code: codeSchema,
  endOtherSessions: z.boolean(),
});
const turnOffSchema = z.strictObject({
  proof: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("passkey"), answer: z.unknown() }),
    z.strictObject({
      kind: z.literal("code"),
      code: codeSchema,
      password: z.string().optional(),
    }),
  ]),
  endOtherSessions: z.boolean(),
});

/** What the handlers need of the app. */
export interface TwoStepHandlerPorts extends TwoStepPorts {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: typeof requireAuth;
  /** Counts one request of the account. */
  readonly admit: (userId: string) => Promise<RateLimitDecision>;
  readonly proof: ProofSources;
  /** Counts one password attempt, with sign-in's counters, or refuses it. */
  readonly admitAttempt: (
    email: string,
    request: Request
  ) => Promise<AttemptAdmission>;
  readonly passwordMatches: (
    password: string,
    storedHash: string
  ) => Promise<boolean>;
  /** Why the account's second step is not passed by this request, or null. */
  readonly codeRefusal: (
    proof: CodeProof,
    request: Request
  ) => Promise<CodeRefusal | null>;
  /** Whether an answer of the browser is one of the holder's passkeys. */
  readonly passkeyProves: (
    holder: SessionKey,
    answer: unknown,
    request: Request
  ) => Promise<boolean>;
  /** Where the request comes from, for the security log. */
  readonly placeOf: (request: Request, userId: string) => ChangePlace;
}

interface Asking extends SessionKey {
  readonly session: AuthenticatedSession;
}

/** The session that asks, once counted, or the answer that refuses it. */
async function askingSession(
  ports: Pick<TwoStepHandlerPorts, "requireAuth" | "admit">
): Promise<Asking | NextResponse> {
  const { session, error } = await ports.requireAuth();
  if (error) return error;
  const { user, sid } = session;
  // Only the test bypass has no name: this session could not be spared.
  if (sid === undefined) return refused({ status: "sign-in-again" });
  const limit = await ports.admit(user.id);
  return limit.allowed
    ? { session, userId: user.id, sid }
    : rateLimitResponse(limit, "Too many requests about two-step sign-in");
}

/** The same, for a session whose owner proved to be there a moment ago. */
async function provenSession(
  ports: TwoStepHandlerPorts
): Promise<Asking | NextResponse> {
  const asking = await askingSession(ports);
  if (asking instanceof NextResponse) return asking;
  return (await recentProofRefusal(asking.session, ports.proof)) ?? asking;
}

/** The body in its agreed shape, or the answer that refuses it. */
async function bodyOf<Body>(
  request: Request,
  schema: z.ZodType<Body>
): Promise<{ readonly value: Body } | NextResponse> {
  const body = await readJsonBodyWithin(request, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.value);
  return parsed.success
    ? { value: parsed.data }
    : jsonError(400, "Invalid input");
}

/** Runs a handler, answers 500 when it throws, and keeps every answer out of caches. */
async function guarded(
  context: string,
  handle: () => Promise<NextResponse>
): Promise<NextResponse> {
  const response = await handle().catch((error: unknown) => {
    logRouteFailure(error, context);
    return jsonError(500, "Could not change two-step sign-in");
  });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

const NOT_OFFERED = "Two-step sign-in is not offered here";

function refused({ status }: { readonly status: string }): NextResponse {
  return jsonError(403, "Confirm that this account is yours", {
    reason: status,
  });
}

function conflict({ status }: { readonly status: string }): NextResponse {
  return jsonError(409, "Two-step sign-in was not changed", {
    reason: status,
  });
}

/** @returns the `POST` handler that makes the key of an app to add */
export function startHandler(ports: TwoStepHandlerPorts) {
  return (): Promise<NextResponse> =>
    guarded("POST /api/user/two-step", async () => {
      const asking = await provenSession(ports);
      if (asking instanceof NextResponse) return asking;
      const { userId, session } = asking;
      const start = await startEnrolment(ports, {
        userId,
        // Every account has an address; the session's type does not say so.
        email: session.user.email ?? userId,
      });
      switch (start.status) {
        case "ready":
          return NextResponse.json({ key: start.key, qr: qrCode(start.uri) });
        case "already-on":
          return conflict(start);
        case "not-offered":
          return jsonError(503, NOT_OFFERED);
        default: {
          const unhandled: never = start;
          return unhandled;
        }
      }
    });
}

/** @returns the `POST` handler that turns two-step on with the app's first code */
export function confirmHandler(ports: TwoStepHandlerPorts) {
  return (request: Request): Promise<NextResponse> =>
    guarded("POST /api/user/two-step/confirm", async () => {
      const asking = await provenSession(ports);
      if (asking instanceof NextResponse) return asking;
      const body = await bodyOf(request, confirmSchema);
      if (body instanceof NextResponse) return body;

      const { userId, sid } = asking;
      const end = await confirmEnrolment(ports, {
        ...body.value,
        userId,
        sid,
        place: ports.placeOf(request, userId),
      });
      switch (end.status) {
        case "on": {
          const { recoveryCodes, ended } = end;
          return NextResponse.json({ recoveryCodes, ended });
        }
        case "wrong-code":
          return jsonError(422, "The code is not right", {
            reason: end.status,
          });
        case "already-on":
        case "start-again":
          return conflict(end);
        case "not-offered":
          return jsonError(503, NOT_OFFERED);
        default: {
          const unhandled: never = end;
          return unhandled;
        }
      }
    });
}

/** @returns the `DELETE` handler that turns two-step off with a code or a passkey */
export function turnOffHandler(ports: TwoStepHandlerPorts) {
  return (request: Request): Promise<NextResponse> =>
    guarded("DELETE /api/user/two-step", async () => {
      const asking = await askingSession(ports);
      if (asking instanceof NextResponse) return asking;
      const body = await bodyOf(request, turnOffSchema);
      if (body instanceof NextResponse) return body;

      const { userId, sid, session } = asking;
      const outcome = await turnOffTwoStep(
        {
          twoStep: ports.twoStep,
          credentials: ports.proof,
          passwordMatches: ports.passwordMatches,
          admitAttempt: (email) => ports.admitAttempt(email, request),
          codeRefusal: (proof) => ports.codeRefusal(proof, request),
          passkeyProves: (holder, answer) =>
            ports.passkeyProves(holder, answer, request),
          now: () => ports.now().getTime(),
        },
        {
          ...body.value,
          userId,
          sid,
          provenAt: session.provenAt,
          place: ports.placeOf(request, userId),
        }
      );
      switch (outcome.status) {
        case "off":
          return NextResponse.json({ ended: outcome.ended });
        case "not-on":
          return conflict(outcome);
        case "too-many-attempts":
          return rateLimitResponse(outcome, "Too many attempts");
        case "password-required":
        case "wrong-password":
        case "sign-in-again":
        case "passkey-refused":
        case "code-required":
        case "wrong-code":
        case "codes-unavailable":
          return refused(outcome);
        default: {
          const unhandled: never = outcome;
          return unhandled;
        }
      }
    });
}

/** @returns the `POST` handler that replaces the recovery codes */
export function renewCodesHandler(ports: TwoStepHandlerPorts) {
  return (request: Request): Promise<NextResponse> =>
    guarded("POST /api/user/recovery-codes", async () => {
      const asking = await provenSession(ports);
      if (asking instanceof NextResponse) return asking;
      const { userId } = asking;
      const recoveryCodes = await renewRecoveryCodes(ports, {
        userId,
        place: ports.placeOf(request, userId),
      });
      return recoveryCodes === null
        ? conflict({ status: "not-on" })
        : NextResponse.json({ recoveryCodes });
    });
}
