/**
 * The second step inside a session: a password given again proves an account
 * with two-step on only together with a code (I-61 requirement 2.2).
 *
 * Identity context, application. `reauthentication/prove-ownership.ts` asks it.
 *
 * @module auth/two-step/code-refusal
 */
import type { AttemptAdmission } from "@/lib/auth/attempt-counters";
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import { isRecentProof } from "@/lib/auth/recent-proof";
import type { SecurityLog } from "@/lib/auth/security-log/security-log";
import { checkCode, type CodeCheckPorts, type CodeKind } from "./check-code";

/** What the check needs from the outside. */
export interface CodeRefusalPorts extends CodeCheckPorts {
  readonly log: Pick<SecurityLog, "record">;
  /** Counts one attempt at a code, or refuses it. */
  readonly admitCode: (
    kind: CodeKind,
    email: string
  ) => Promise<AttemptAdmission>;
}

/** Whose code, and what they gave. */
export interface CodeProof {
  readonly userId: string;
  readonly email: string;
  /** What the player typed; undefined when the page did not ask yet. */
  readonly code?: string;
  /**
   * When the owner last proved to be there in this session. Every proof takes
   * the second step, so a recent one spares the code. Left out where the code
   * would open ten more minutes: a proof must not renew itself.
   */
  readonly provenAt?: number;
}

/** Why the second step is not passed. */
export type CodeRefusal =
  | { readonly status: "code-required" }
  | { readonly status: "wrong-code" }
  | { readonly status: "codes-unavailable" }
  | { readonly status: "too-many-attempts"; readonly retryAfterMs: number };

/**
 * @param place - where the request comes from, for the security log
 * @returns why the second step is not passed, or null when it is, or when the
 *   account has none
 * @throws when a store fails: nothing is then proven
 */
export async function codeRefusal(
  ports: CodeRefusalPorts,
  { userId, email, code, provenAt }: CodeProof,
  place: ChangePlace
): Promise<CodeRefusal | null> {
  const { twoStep, admitCode, log, now } = ports;
  const factor = await twoStep.factorOf(userId);
  if (!factor?.confirmedAt) return null;
  const isProvenSince =
    provenAt !== undefined && provenAt >= factor.confirmedAt.getTime();
  if (isProvenSince && isRecentProof(provenAt, now().getTime())) return null;
  if (code === undefined || code.trim() === "") {
    return { status: "code-required" };
  }

  const outcome = await checkCode<number>(ports, {
    userId,
    typed: code,
    place,
    admit: async (kind) => {
      const admission = await admitCode(kind, email);
      return admission.allowed
        ? admission
        : { allowed: false, refusal: admission.retryAfterMs };
    },
  });
  switch (outcome.status) {
    case "right":
    case "off":
      return null;
    case "wrong-code":
      await log.record(userId, {
        type: "second-step-failed",
        method: null,
        ...place,
        at: now(),
      });
      return outcome;
    case "codes-unavailable":
      return outcome;
    case "refused":
      return { status: "too-many-attempts", retryAfterMs: outcome.refusal };
    default: {
      const unhandled: never = outcome;
      return unhandled;
    }
  }
}
