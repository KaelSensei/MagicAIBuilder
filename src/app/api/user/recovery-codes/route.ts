/**
 * `POST /api/user/recovery-codes`: ten new recovery codes for the signed-in
 * player, which void the old ones (I-61 slice 9). The answers are in
 * `two-step-handlers.ts`.
 *
 * Identity context. Session only, with a recent proof.
 *
 * @module api/user/recovery-codes
 */
import { checkRateLimit } from "@/lib/rate-limit";
import { twoStepHandlerPorts } from "@/app/api/user/two-step/two-step-handler-ports";
import { renewCodesHandler } from "@/app/api/user/two-step/two-step-handlers";

const handle = renewCodesHandler({
  ...twoStepHandlerPorts,
  admit: (userId) => checkRateLimit("two-step-account", userId),
});

/** POST /api/user/recovery-codes: no body. */
export async function POST(request: Request) {
  return handle(request);
}
