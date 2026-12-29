/**
 * `POST /api/user/reauth/passkey/options`: what to ask the browser, so that the
 * signed-in player shows that they are there with a passkey (I-61 slice 8). It
 * takes no body. The answers are in `passkey-proof-handlers.ts`.
 *
 * Identity context. Session only.
 *
 * @module api/user/reauth/passkey/options
 */
import { proofOptionsHandler } from "@/app/api/user/reauth/passkey/passkey-proof-handlers";
import { passkeyProofPorts } from "@/app/api/user/reauth/passkey/passkey-proof-ports";
import { checkRateLimit } from "@/lib/rate-limit";

const handle = proofOptionsHandler({
  ...passkeyProofPorts,
  admit: (userId) => checkRateLimit("passkey-account", userId),
});

/** POST /api/user/reauth/passkey/options */
export async function POST() {
  return handle();
}
