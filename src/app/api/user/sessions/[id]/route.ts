/**
 * `DELETE /api/user/sessions/:id`: ends one of the player's other sessions
 * (I-61 slice 4). The answers are in `end-session-handlers.ts`.
 *
 * Identity context. Session only, with a recent proof.
 *
 * @module api/user/sessions/[id]
 */
import type { RouteParams } from "@/lib/api/route-kit";
import { endOneHandler } from "@/app/api/user/sessions/end-session-handlers";
import { endSessionPorts } from "@/app/api/user/sessions/end-session-ports";

const handle = endOneHandler(endSessionPorts);

/** DELETE /api/user/sessions/:id */
export async function DELETE(request: Request, context: RouteParams<"id">) {
  return handle(request, context);
}
