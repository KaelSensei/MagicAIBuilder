/**
 * One attempt at a code of the second step: may it go on (I-61 requirements 4.4
 * and 8.2 to 8.5). How attempts are counted is `attempt-counters.ts`'s subject.
 *
 * Identity context, server only. Signing in and every check from the settings
 * share these counters, which are not the password's.
 *
 * Six digits can be guessed, so failures in a row slow the next one. A recovery
 * code cannot, and must open the account while a stranger who knows the password
 * keeps that counter full: only the client's address limits it.
 *
 * @module auth/two-step/code-attempt
 */
import "server-only";
import {
  admitAttempt,
  admitFromClient,
  type AttemptAdmission,
  type AttemptCounters,
} from "@/lib/auth/attempt-counters";
import { RATE_LIMITS } from "@/lib/rate-limit/limits";
import type { CodeKind } from "./check-code";

const COUNTERS: AttemptCounters = {
  client: {
    scope: "second-step-client",
    limit: RATE_LIMITS["second-step-client"],
  },
  anywhere: "second-step-email",
  device: "second-step-own-device",
  network: "second-step-own-network",
};

/** Counts one attempt at a code of an account, or refuses it. */
export function admitCodeAttempt(
  kind: CodeKind,
  { email, request }: { readonly email: string; readonly request: Request }
): Promise<AttemptAdmission> {
  return kind === "app"
    ? admitAttempt(COUNTERS, { email: email.toLowerCase(), request })
    : admitFromClient(COUNTERS, request);
}
