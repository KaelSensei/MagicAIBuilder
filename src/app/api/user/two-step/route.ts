/**
 * `/api/user/two-step`: starts adding an authenticator app to the signed-in
 * player's account, or turns two-step sign-in off (I-61 slice 9). The answers
 * are in `two-step-handlers.ts`.
 *
 * Identity context. Session only. Whether it is on is in `GET /api/user/security`.
 *
 * @module api/user/two-step
 */
import { checkRateLimit } from "@/lib/rate-limit";
import { twoStepHandlerPorts } from "./two-step-handler-ports";
import {
  startHandler,
  turnOffHandler,
  type TwoStepHandlerPorts,
} from "./two-step-handlers";

const ports: TwoStepHandlerPorts = {
  ...twoStepHandlerPorts,
  admit: (userId) => checkRateLimit("two-step-account", userId),
};
const start = startHandler(ports);
const turnOff = turnOffHandler(ports);

/** POST /api/user/two-step: no body. */
export async function POST() {
  return start();
}

/**
 * DELETE /api/user/two-step: `{ "proof": …, "endOtherSessions": true }`, where
 * the proof is `{ "kind": "code", "code": "…", "password": "…" }` or
 * `{ "kind": "passkey", "answer": … }`. The password is for a session whose last
 * proof is over ten minutes old.
 */
export async function DELETE(request: Request) {
  return turnOff(request);
}
