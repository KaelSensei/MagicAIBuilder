/**
 * `POST /api/user/reauth/passkey`: the signed-in player gives one of their
 * passkeys, so that this session may do what asks for a recent proof (I-61
 * slice 8). The answers are in `passkey-proof-handlers.ts`.
 *
 * Identity context. Session only.
 *
 * @module api/user/reauth/passkey
 */
import { checkRateLimit } from "@/lib/rate-limit";
import { passkeyProofHandler } from "./passkey-proof-handlers";
import { passkeyProofPorts } from "./passkey-proof-ports";

const handle = passkeyProofHandler({
  ...passkeyProofPorts,
  admit: (userId) => checkRateLimit("passkey-account", userId),
});

/** POST /api/user/reauth/passkey: `{ "answer": … }`. */
export async function POST(request: Request) {
  return handle(request);
}
