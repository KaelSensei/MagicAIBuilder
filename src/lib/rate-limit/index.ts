/**
 * The rate limits as the server uses them: `checkRateLimit` for a route, and
 * the shared store for the password attempts.
 *
 * Shared kernel, server only: it wires the stores together. The rules are in
 * `limits.ts`, the port in `rate-limit-store.ts`. Not for the Edge runtime,
 * which cannot run Prisma.
 *
 * @module rate-limit
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { logger } from "@/lib/logger";
import { createInstanceRateLimitStore } from "./instance-store";
import { RATE_LIMITS, type RateLimitName } from "./limits";
import { createPostgresRateLimitStore } from "./postgres-store";
import type { RateLimitDecision, RateLimitStore } from "./rate-limit-store";
import { createResilientRateLimitStore } from "./resilient-store";

export { getClientIp, UNKNOWN_CLIENT_IP } from "./client-ip";
export type { RateLimitDecision } from "./rate-limit-store";

const instanceStore = createInstanceRateLimitStore();
let connectedStore: RateLimitStore | undefined;

/**
 * Says that the limits got looser, without the message: a database error can
 * quote the values of its query.
 */
function logFailure(cause: unknown): void {
  logger.warn("Shared rate limits unavailable", "rate-limit", {
    cause: cause instanceof Error ? cause.name : "unknown",
  });
}

/**
 * The store every server instance shares, which falls back to this instance's
 * memory when the database fails.
 *
 * Without the Auth.js secret there is nothing to hide the subjects with, so
 * the instance counts alone. Auth.js refuses to work without that secret, so
 * this only happens in unit tests.
 */
export function sharedRateLimitStore(): RateLimitStore {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) return instanceStore;
  connectedStore ??= createResilientRateLimitStore({
    shared: createPostgresRateLimitStore({ db: prisma, secret }),
    instance: instanceStore,
    onFailure: logFailure,
  });
  return connectedStore;
}

/**
 * Counts one request against a limit of `limits.ts`, and says whether it may
 * go on. A refused request is not counted. It never rejects for a database
 * failure.
 *
 * @param name - the limit
 * @param subject - who is counted: an account id, or `getClientIp(request)`
 */
export function checkRateLimit(
  name: RateLimitName,
  subject: string
): Promise<RateLimitDecision> {
  const { tier, requests, windowMs } = RATE_LIMITS[name];
  const store = tier === "shared" ? sharedRateLimitStore() : instanceStore;
  return store.hit(
    { scope: name, subject },
    { kind: "window", requests, windowMs }
  );
}
