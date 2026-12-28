/**
 * `GET /api/user/security`: where the signed-in player's account is signed in, what opens it
 * and what happened to it in the last 90 days (I-61 slices 4 and 8 to 10).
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
import { twoStepPorts } from "@/lib/auth/two-step/two-step-ports";
import { securityHandler } from "./security-handler";

const handle = securityHandler({
  requireAuth,
  sessions: sessionStore,
  log: securityLog,
  passkeys: passkeyPorts.passkeys,
  passkeysOffered: passkeyPorts.party !== null,
  twoStep: twoStepPorts.twoStep,
  twoStepOffered: twoStepPorts.keys !== null,
  now: () => new Date(),
});

/** GET /api/user/security */
export async function GET() {
  return handle();
}
