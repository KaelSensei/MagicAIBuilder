/**
 * The second step of a sign-in (I-61 requirement 4.4): asks for it when the
 * first one passed, and checks it.
 *
 * Identity context, application. Between the two there is no session, no cookie
 * of one and no row of one: only a pending sign-in that the browser holds the
 * token of.
 *
 * @module auth/two-step/second-step
 */
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import type { SecurityLog } from "@/lib/auth/security-log/security-log";
import {
  checkCode,
  type CodeAdmission,
  type CodeCheckPorts,
  type CodeKind,
} from "./check-code";
import {
  PENDING_LASTS_MS,
  pendingTokenHash,
  type FirstStepPassed,
  type PendingHolder,
  type PendingStore,
} from "./pending-sign-in";
import type { SecondStepRefusal } from "./second-step-page";

/** What the second step needs from the outside. */
export interface SecondStepPorts extends CodeCheckPorts {
  readonly pending: PendingStore;
  readonly log: Pick<SecurityLog, "record">;
}

/**
 * Asks for the second step when the account has one.
 *
 * It reads whether two-step is on without looking at the server's key: an
 * account that has it on is never let in because the key is missing.
 *
 * @param token - a fresh random value only the browser that signs in is given
 * @returns whether the sign-in must stop here
 * @throws when the store fails: nobody is then let in
 */
export async function askSecondStep(
  { twoStep, pending, now }: SecondStepPorts,
  first: FirstStepPassed,
  token: () => string
): Promise<boolean> {
  const factor = await twoStep.factorOf(first.userId);
  if (!factor?.confirmedAt) return false;
  const at = now();
  await pending.open(
    {
      ...first,
      tokenHash: pendingTokenHash(token()),
      expiresAt: new Date(at.getTime() + PENDING_LASTS_MS),
    },
    at
  );
  return true;
}

/** A code given for a pending sign-in. */
export interface SecondStepClaim {
  /** The token the browser holds; null when it holds none. */
  readonly token: string | null;
  readonly typed: string;
  readonly placeOf: (userId: string) => ChangePlace;
  /** Counts the attempt against the client and the account, or refuses it. */
  readonly admit: (
    kind: CodeKind,
    email: string
  ) => Promise<
    | { readonly allowed: true; readonly passed: () => Promise<void> }
    | { readonly allowed: false }
  >;
}

/** What came of it. Only `passed` opens a session. */
export type SecondStepOutcome =
  | {
      readonly status: "passed";
      readonly holder: PendingHolder;
      readonly first: FirstStepPassed;
    }
  | { readonly status: SecondStepRefusal };

const EXPIRED = { status: "expired" } as const;

/**
 * Checks a code, then closes the pending sign-in it was given for.
 *
 * @throws when a store fails: nobody is then let in
 */
export async function passSecondStep(
  ports: SecondStepPorts,
  { token, typed, placeOf, admit }: SecondStepClaim
): Promise<SecondStepOutcome> {
  if (token === null) return EXPIRED;
  const { pending, log, now } = ports;
  const tokenHash = pendingTokenHash(token);
  const holder = await pending.holderOf(tokenHash, now());
  if (holder === null) return EXPIRED;

  const place = placeOf(holder.id);
  const outcome = await checkCode<"wait" | "expired">(ports, {
    userId: holder.id,
    typed,
    place,
    admit: async (kind): Promise<CodeAdmission<"wait" | "expired">> => {
      const admission = await admit(kind, holder.email);
      if (!admission.allowed) return { allowed: false, refusal: "wait" };
      return (await pending.takeAttempt(tokenHash, now()))
        ? admission
        : { allowed: false, refusal: "expired" };
    },
  });

  switch (outcome.status) {
    case "right": {
      const first = await pending.close(tokenHash, now());
      return first ? { status: "passed", holder, first } : EXPIRED;
    }
    case "wrong-code":
      await log.record(holder.id, {
        type: "second-step-failed",
        method: null,
        ...place,
        at: now(),
      });
      return outcome;
    case "refused":
      return { status: outcome.refusal };
    case "codes-unavailable":
      return outcome;
    case "off":
      // Turned off elsewhere since the first step: the player signs in again.
      return EXPIRED;
    default: {
      const unhandled: never = outcome;
      return unhandled;
    }
  }
}
