/**
 * `PATCH` and `DELETE /api/user/passkeys/:id`: renames one of the player's
 * passkeys, or takes it away (I-61 slice 8). The answers are in
 * `passkey-handlers.ts`.
 *
 * Identity context. Session only; `DELETE` with a recent proof.
 *
 * @module api/user/passkeys/[id]
 */
import { passkeyHandlerPorts } from "@/app/api/user/passkeys/passkey-handler-ports";
import {
  removePasskeyHandler,
  renamePasskeyHandler,
} from "@/app/api/user/passkeys/passkey-handlers";
import type { RouteParams } from "@/lib/api/route-kit";
import { checkRateLimit } from "@/lib/rate-limit";

const ports = {
  ...passkeyHandlerPorts,
  admit: (userId: string) => checkRateLimit("passkey-account", userId),
};
const rename = renamePasskeyHandler(ports);
const remove = removePasskeyHandler(ports);

/** PATCH /api/user/passkeys/:id: `{ "name": "…" }`. */
export async function PATCH(request: Request, context: RouteParams<"id">) {
  return rename(request, context);
}

/** DELETE /api/user/passkeys/:id: `{ "endOtherSessions": true }`. */
export async function DELETE(request: Request, context: RouteParams<"id">) {
  return remove(request, context);
}
