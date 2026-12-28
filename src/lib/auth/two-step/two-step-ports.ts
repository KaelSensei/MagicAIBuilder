/**
 * The ports of two-step sign-in wired to the app: one place for the routes, for
 * sign-in and for a password given again.
 *
 * Identity context, composition root, server only.
 *
 * @module auth/two-step/two-step-ports
 */
import "server-only";
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import { securityLog } from "@/lib/auth/security-log/prisma-security-log";
import { signInPlaceOf } from "@/lib/auth/session-registry/sign-in-place";
import { logger } from "@/lib/logger";
import { admitCodeAttempt } from "./code-attempt";
import { codeRefusal, type CodeProof, type CodeRefusal } from "./code-refusal";
import { pendingStore } from "./prisma-pending-store";
import { twoStepStore } from "./prisma-two-step-store";
import type { SecretKeys } from "./secret-box";
import { twoStepKeysFrom } from "./two-step-keys";

/** The variables already reported, so that each is reported once an instance. */
const reported = new Set<string>();

function reportMalformed(variable: string): void {
  if (reported.has(variable)) return;
  reported.add(variable);
  // The name only: what it holds may be a real key with a typing mistake.
  logger.warn("A key of two-step sign-in cannot be read", "auth/two-step", {
    variable,
  });
}

/** What two-step sign-in runs on in PostgreSQL, with the server's keys. */
export const twoStepPorts = {
  twoStep: twoStepStore,
  pending: pendingStore,
  log: securityLog,
  now: () => new Date(),
  get keys(): SecretKeys | null {
    return twoStepKeysFrom(process.env, reportMalformed);
  },
};

/** Where a request comes from, for the security log. */
export function placeOf(request: Request, userId: string): ChangePlace {
  // No secret: the log does not name the browser, so none is needed.
  const { browser, os, country } = signInPlaceOf(request, userId, undefined);
  return { browser, os, country };
}

/** Why the second step of an account is not passed by this request, or null. */
export function secondStepRefusal(
  proof: CodeProof,
  request: Request
): Promise<CodeRefusal | null> {
  return codeRefusal(
    {
      ...twoStepPorts,
      admitCode: (kind, email) => admitCodeAttempt(kind, { email, request }),
    },
    proof,
    placeOf(request, proof.userId)
  );
}
