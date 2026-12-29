/**
 * The handlers' ports wired to the app, but for the limit: each route names its
 * own, where `route-limits.test.ts` reads it.
 *
 * @module api/user/reauth/passkey/passkey-proof-ports
 */
import "server-only";
import { requireAuth } from "@/lib/auth/helpers";
import { passkeyPorts } from "@/lib/auth/passkeys/passkey-ports";
import { sessionStore } from "@/lib/auth/session-registry/prisma-session-store";
import type { PasskeyProofPorts } from "./passkey-proof-handlers";

/** What checks a proof against PostgreSQL. */
export const passkeyProofPorts: Omit<PasskeyProofPorts, "admit"> = {
  ...passkeyPorts,
  requireAuth,
  sessions: sessionStore,
};
