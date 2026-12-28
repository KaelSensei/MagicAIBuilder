/**
 * `GET /api/user/security`: where the signed-in player's account is signed in, what opens it
 * and what happened to it in the last 90 days (I-61 slices 4 and 8).
 *
 * Identity context. Session only. The answer is `accountSecuritySchema`: no IP
 * address, no user agent, and never the name of a session or of a browser.
 *
 * @module api/user/security
 */
import { requireAuth } from "@/lib/auth/helpers";
import { passkeyPorts } from "@/lib/auth/passkeys/passkey-ports";
import { securityLog } from "@/lib/auth/security-log/prisma-security-log";
import { sessionStore } from "@/lib/auth/session-registry/prisma-session-store";
import { securityHandler } from "./security-handler";

const handle = securityHandler({
  requireAuth,
  sessions: sessionStore,
  log: securityLog,
  passkeys: passkeyPorts.party && passkeyPorts.passkeys,
  now: () => new Date(),
});

/** GET /api/user/security */
export async function GET() {
  return handle();
}
