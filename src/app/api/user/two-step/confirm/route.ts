/**
 * `POST /api/user/two-step/confirm`: turns two-step sign-in on once the app the
 * player added shows a right code (I-61 slice 9). The answers are in
 * `two-step-handlers.ts`.
 *
 * Identity context. Session only, with a recent proof.
 *
 * @module api/user/two-step/confirm
 */
import { checkRateLimit } from "@/lib/rate-limit";
import { twoStepHandlerPorts } from "@/app/api/user/two-step/two-step-handler-ports";
import { confirmHandler } from "@/app/api/user/two-step/two-step-handlers";

const handle = confirmHandler({
  ...twoStepHandlerPorts,
  admit: (userId) => checkRateLimit("two-step-account", userId),
});

/** POST /api/user/two-step/confirm: `{ "code": "…", "endOtherSessions": true }`. */
export async function POST(request: Request) {
  return handle(request);
}
