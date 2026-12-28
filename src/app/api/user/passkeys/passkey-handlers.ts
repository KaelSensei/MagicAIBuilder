/**
 * The handlers that add, rename and remove a player's own passkeys, built on
 * the ports their routes give them, so their tests run the real use cases on
 * in-memory stores (I-61 requirements 3.1, 3.6 and 7.5).
 *
 * Identity context, HTTP edge. The account and the session come from the cookie
 * only.
 *
 * | Answer | When                                                                  |
 * | ------ | --------------------------------------------------------------------- |
 * | 200    | `options`: what to give the browser; or `ended`: how many sessions did |
 * | 201    | the passkey is kept; `id` and `name`                                  |
 * | 400    | the body does not have the right shape                                |
 * | 401    | no session                                                            |
 * | 403    | no proof in the last ten minutes, to add or to remove; `reason` says which one to give |
 * | 404    | not one of the player's passkeys                                      |
 * | 409    | `reason`: `too-many`, `already-registered` or `last-way-in`           |
 * | 413    | a body over `MAX_BODY_BYTES`                                          |
 * | 422    | `reason`: `refused`, the browser's answer is not right, or came too late |
 * | 429    | too many requests; `Retry-After` says when                            |
 * | 500    | the database did not answer; nothing was written                      |
 * | 503    | passkeys are not offered here (`relying-party.ts`), or not yet        |
 *
 * @module api/user/passkeys/passkey-handlers
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
  type RouteParams,
} from "@/lib/api/route-kit";
import type { AuthenticatedSession, requireAuth } from "@/lib/auth/helpers";
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import {
  MAX_PASSKEY_NAME,
  type PasskeyStore,
} from "@/lib/auth/passkeys/passkey-store";
import {
  finishRegistration,
  startRegistration,
  type RegistrationOutcome,
  type RegistrationPorts,
} from "@/lib/auth/passkeys/register-passkey";
import {
  recentProofRefusal,
  type ProofSources,
} from "@/lib/auth/reauthentication/require-recent-proof";
import type { SessionKey } from "@/lib/auth/session-registry/session-store";
import type { RateLimitDecision } from "@/lib/rate-limit";

/** What a browser answers takes 1 to 4 kB, post-quantum keys included. */
const MAX_BODY_BYTES = 16_384;

const nameSchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_PASSKEY_NAME)
  // A control character is no name, and PostgreSQL refuses the first of them.
  .regex(/^\P{Cc}*$/u);
const newPasskeySchema = z.strictObject({
  answer: z.unknown(),
  name: nameSchema,
});
const renameSchema = z.strictObject({ name: nameSchema });
const removalSchema = z.strictObject({ endOtherSessions: z.boolean() });

/** What a row's id looks like. Anything else is no passkey, without a query. */
const ROW_ID = /^[a-z0-9-]{1,64}$/i;

/** What the handlers need of the app. */
export interface PasskeyHandlerPorts extends RegistrationPorts {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: typeof requireAuth;
  /** Counts one request of the account. */
  readonly admit: (userId: string) => Promise<RateLimitDecision>;
  readonly proof: ProofSources;
  readonly passkeys: Pick<
    PasskeyStore,
    "credentialsOf" | "add" | "rename" | "remove"
  >;
  /** Where the request comes from, for the security log. */
  readonly placeOf: (request: Request, userId: string) => ChangePlace;
}

interface Asking extends SessionKey {
  readonly session: AuthenticatedSession;
}

/** The session that asks, or the answer that refuses it. */
async function askingSession(
  ports: Pick<PasskeyHandlerPorts, "requireAuth">
): Promise<Asking | NextResponse> {
  const { session, error } = await ports.requireAuth();
  if (error) return error;
  const { user, sid } = session;
  // Only the test bypass has no name: no challenge could be sent to it.
  return sid === undefined
    ? jsonError(403, "Sign in again", { reason: "sign-in-again" })
    : { session, userId: user.id, sid };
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

/** Runs a handler, and answers 500 when it throws. */
async function guarded(
  context: string,
  handle: () => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    return await handle();
  } catch (error) {
    logRouteFailure(error, context);
    return jsonError(500, "Could not change the account's passkeys");
  }
}

const tooMany = (denial: { readonly retryAfterMs: number }) =>
  rateLimitResponse(denial, "Too many requests about passkeys");
const NOT_FOUND = "Passkey not found";
const UNAVAILABLE = "Passkeys are not available here";

/** @returns the `POST` handler that says what to ask the browser to add a passkey */
export function creationOptionsHandler(ports: PasskeyHandlerPorts) {
  return (): Promise<NextResponse> =>
    guarded("POST /api/user/passkeys/options", async () => {
      const asking = await askingSession(ports);
      if (asking instanceof NextResponse) return asking;
      const refusal = await recentProofRefusal(asking.session, ports.proof);
      if (refusal) return refusal;
      const limit = await ports.admit(asking.userId);
      if (!limit.allowed) return tooMany(limit);

      const { userId, sid, session } = asking;
      const { email, name = null } = session.user;
      const start = await startRegistration(
        ports,
        { userId, sid },
        // Every account has an address; the session's type does not say so.
        { email: email ?? userId, name }
      );
      switch (start.status) {
        case "ready":
          return NextResponse.json({ options: start.options });
        case "too-many":
          return jsonError(409, "The account has too many passkeys", {
            reason: start.status,
          });
        case "unavailable":
          return jsonError(503, UNAVAILABLE);
        default: {
          const unhandled: never = start;
          return unhandled;
        }
      }
    });
}

/** @returns the `POST` handler that keeps the passkey the browser made */
export function addPasskeyHandler(ports: PasskeyHandlerPorts) {
  return (request: Request): Promise<NextResponse> =>
    guarded("POST /api/user/passkeys", async () => {
      const asking = await askingSession(ports);
      if (asking instanceof NextResponse) return asking;
      const { userId, sid } = asking;
      const limit = await ports.admit(userId);
      if (!limit.allowed) return tooMany(limit);
      const body = await bodyOf(request, newPasskeySchema);
      if (body instanceof NextResponse) return body;

      const outcome = await finishRegistration(
        ports,
        { userId, sid },
        { ...body.value, place: ports.placeOf(request, userId) }
      );
      return registrationAnswer(outcome);
    });
}

function registrationAnswer(outcome: RegistrationOutcome): NextResponse {
  switch (outcome.status) {
    case "added": {
      const { id, name } = outcome.passkey;
      return NextResponse.json({ id, name }, { status: 201 });
    }
    case "too-many":
    case "already-registered":
      return jsonError(409, "The passkey was not added", {
        reason: outcome.status,
      });
    case "refused":
      return jsonError(422, "The passkey could not be checked", {
        reason: outcome.status,
      });
    case "no-account":
      return jsonError(401, "Unauthorized");
    default: {
      const unhandled: never = outcome;
      return unhandled;
    }
  }
}

/** @returns the `PATCH` handler that renames one passkey, named by its row's id */
export function renamePasskeyHandler(ports: PasskeyHandlerPorts) {
  return (
    request: Request,
    { params }: RouteParams<"id">
  ): Promise<NextResponse> =>
    guarded("PATCH /api/user/passkeys/:id", async () => {
      const asking = await askingSession(ports);
      if (asking instanceof NextResponse) return asking;
      const limit = await ports.admit(asking.userId);
      if (!limit.allowed) return tooMany(limit);
      const body = await bodyOf(request, renameSchema);
      if (body instanceof NextResponse) return body;

      const { id } = await params;
      const { name } = body.value;
      const isRenamed =
        ROW_ID.test(id) &&
        (await ports.passkeys.rename(asking.userId, id, name));
      return isRenamed
        ? NextResponse.json({ id, name })
        : jsonError(404, NOT_FOUND);
    });
}

/** @returns the `DELETE` handler that removes one passkey, named by its row's id */
export function removePasskeyHandler(ports: PasskeyHandlerPorts) {
  return (
    request: Request,
    { params }: RouteParams<"id">
  ): Promise<NextResponse> =>
    guarded("DELETE /api/user/passkeys/:id", async () => {
      const asking = await askingSession(ports);
      if (asking instanceof NextResponse) return asking;
      const refusal = await recentProofRefusal(asking.session, ports.proof);
      if (refusal) return refusal;
      const body = await bodyOf(request, removalSchema);
      if (body instanceof NextResponse) return body;

      const { id } = await params;
      if (!ROW_ID.test(id)) return jsonError(404, NOT_FOUND);
      const { userId, sid } = asking;
      const outcome = await ports.passkeys.remove({
        userId,
        sid,
        id,
        ...body.value,
        place: ports.placeOf(request, userId),
        at: ports.now(),
      });
      switch (outcome.status) {
        case "removed":
          return NextResponse.json({ ended: outcome.ended });
        case "not-found":
          return jsonError(404, NOT_FOUND);
        case "last-way-in":
          return jsonError(409, "Nothing else opens this account", {
            reason: outcome.status,
          });
        default: {
          const unhandled: never = outcome;
          return unhandled;
        }
      }
    });
}
