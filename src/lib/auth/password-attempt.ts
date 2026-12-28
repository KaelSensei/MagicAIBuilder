/**
 * One attempt at an account's password: may it go on. Whether the password is
 * right is `password-hasher.ts`'s subject, and how attempts are counted
 * `attempt-counters.ts`'s.
 *
 * Identity context, server only. Sign-in (`config.ts`), the deletion of an
 * account (`DELETE /api/user/profile`), a change of password
 * (`PUT /api/user/password`) and a password given again
 * (`POST /api/user/reauth`) use it, and share its counters: a stolen session
 * gives no extra guesses.
 *
 * @module auth/password-attempt
 */
import "server-only";
import { RATE_LIMITS } from "@/lib/rate-limit/limits";
import {
  admitAttempt,
  type AttemptAdmission,
  type AttemptCounters,
} from "./attempt-counters";

export { rememberSignInPlace, type AttemptAdmission } from "./attempt-counters";

const COUNTERS: AttemptCounters = {
  client: { scope: "sign-in-client", limit: RATE_LIMITS["sign-in-client"] },
  anywhere: "sign-in-email",
  device: "sign-in-own-device",
  network: "sign-in-own-network",
};

/**
 * Counts one password attempt as failed and says whether it may go on.
 *
 * @param email - the account's address, trimmed and in lower case
 * @param request - the request that carries the attempt, for its client address
 */
export function admitPasswordAttempt(
  email: string,
  request: Request
): Promise<AttemptAdmission> {
  return admitAttempt(COUNTERS, { email, request });
}
