/**
 * `POST /api/user/passkeys`: keeps the passkey the player's browser just made
 * (I-61 slice 8). The answers are in `passkey-handlers.ts`.
 *
 * Identity context. Session only. The list is in `GET /api/user/security`.
 *
 * @module api/user/passkeys
 */
import { checkRateLimit } from "@/lib/rate-limit";
import { passkeyHandlerPorts } from "./passkey-handler-ports";
import { addPasskeyHandler } from "./passkey-handlers";

const handle = addPasskeyHandler({
  ...passkeyHandlerPorts,
  admit: (userId) => checkRateLimit("passkey-account", userId),
});

/** POST /api/user/passkeys: `{ "answer": …, "name": "…" }`. */
export async function POST(request: Request) {
  return handle(request);
}
