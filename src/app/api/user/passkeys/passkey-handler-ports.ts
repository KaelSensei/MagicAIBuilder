/**
 * The handlers' ports wired to the app, but for the limit: each route names its
 * own, where `route-limits.test.ts` reads it.
 *
 * @module api/user/passkeys/passkey-handler-ports
 */
import "server-only";
import { requireAuth } from "@/lib/auth/helpers";
import { passkeyPorts } from "@/lib/auth/passkeys/passkey-ports";
import { proofSources } from "@/lib/auth/reauthentication/require-recent-proof";
import type { PasskeyHandlerPorts } from "./passkey-handlers";

/** What changes an account's passkeys in PostgreSQL. */
export const passkeyHandlerPorts: Omit<PasskeyHandlerPorts, "admit"> = {
  ...passkeyPorts,
  requireAuth,
  proof: proofSources,
};
