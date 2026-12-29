/**
 * `POST /api/user/passkeys/options`: what to ask the browser to make a passkey
 * for the signed-in player (I-61 slice 8). It takes no body. The answers are in
 * `passkey-handlers.ts`.
 *
 * Identity context. Session only, with a recent proof.
 *
 * @module api/user/passkeys/options
 */
import { passkeyHandlerPorts } from "@/app/api/user/passkeys/passkey-handler-ports";
import { creationOptionsHandler } from "@/app/api/user/passkeys/passkey-handlers";
import { checkRateLimit } from "@/lib/rate-limit";

const handle = creationOptionsHandler({
  ...passkeyHandlerPorts,
  admit: (userId) => checkRateLimit("passkey-account", userId),
});

/** POST /api/user/passkeys/options */
export async function POST() {
  return handle();
}
