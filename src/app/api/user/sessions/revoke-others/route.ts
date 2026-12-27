/**
 * `POST /api/user/sessions/revoke-others`: "Sign out everywhere else" (I-61
 * slice 4). It takes no body. The answers are in `end-session-handlers.ts`.
 *
 * Identity context. Session only, with a recent proof.
 *
 * @module api/user/sessions/revoke-others
 */
import { endOthersHandler } from "@/app/api/user/sessions/end-session-handlers";
import { endSessionPorts } from "@/app/api/user/sessions/end-session-ports";

const handle = endOthersHandler(endSessionPorts);

/** POST /api/user/sessions/revoke-others */
export async function POST() {
  return handle();
}
