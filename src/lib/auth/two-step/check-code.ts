/**
 * Checks one code of the second step: six digits of the app, or a recovery code
 * (I-61 requirements 4.2 and 4.3).
 *
 * Identity context, application. Signing in, giving a password again and
 * turning two-step off all come through here, so a code that served one of them
 * serves none of the others.
 *
 * @module auth/two-step/check-code
 */
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import { recoveryCodeHash } from "./recovery-codes";
import { openSecret, sealSecret, type SecretKeys } from "./secret-box";
import { acceptedStep, isAppCode } from "./totp";
import type { StoredFactor, TwoStepStore } from "./two-step-store";

/** Which of the two kinds of code was typed. */
export type CodeKind = "app" | "recovery";

/** What the check needs from the outside. */
export interface CodeCheckPorts {
  readonly twoStep: Pick<
    TwoStepStore,
    "factorOf" | "spendStep" | "spendRecoveryCode"
  >;
  /** Null when the server has no key: the codes of an app cannot be checked. */
  readonly keys: SecretKeys | null;
  readonly now: () => Date;
}

/** Whether a code may be tried, and why not. */
export type CodeAdmission<Refusal> =
  | {
      readonly allowed: true;
      /** To call once the code proved right. */
      readonly passed: () => Promise<void>;
    }
  | { readonly allowed: false; readonly refusal: Refusal };

/** A code to check. */
export interface CodeClaim<Refusal> {
  readonly userId: string;
  /** What the player typed. */
  readonly typed: string;
  /** Where the request comes from, for the security log. */
  readonly place: ChangePlace;
  /** Counts the attempt, or refuses it. Not asked about a text that is no code. */
  readonly admit: (kind: CodeKind) => Promise<CodeAdmission<Refusal>>;
}

/** What came of a code. Only `right` spent it. */
export type CodeOutcome<Refusal> =
  | { readonly status: "right" }
  | { readonly status: "wrong-code" }
  /** The code of the app may be right: the server cannot open the app's secret. */
  | { readonly status: "codes-unavailable" }
  /** The account has no two-step to check a code for. */
  | { readonly status: "off" }
  | { readonly status: "refused"; readonly refusal: Refusal };

const WRONG = { status: "wrong-code" } as const;

async function byApp<Refusal>(
  { userId, typed, admit }: CodeClaim<Refusal>,
  factor: StoredFactor,
  { twoStep, keys, now }: CodeCheckPorts
): Promise<CodeOutcome<Refusal>> {
  const secret = keys && openSecret(keys, userId, factor);
  if (!keys || !secret) return { status: "codes-unavailable" };
  const admission = await admit("app");
  if (!admission.allowed) {
    return { status: "refused", refusal: admission.refusal };
  }
  const step = acceptedStep(secret, typed, now());
  if (step === null) return WRONG;
  const { secretCiphertext, keyId } = factor;
  const resealed =
    keyId === keys.current.id ? null : sealSecret(keys, userId, secret);
  const isSpent = await twoStep.spendStep({
    userId,
    secretCiphertext,
    step,
    resealed,
  });
  if (!isSpent) return WRONG;
  await admission.passed();
  return { status: "right" };
}

async function byRecoveryCode<Refusal>(
  { userId, typed, place, admit }: CodeClaim<Refusal>,
  { twoStep, now }: CodeCheckPorts
): Promise<CodeOutcome<Refusal>> {
  const codeHash = recoveryCodeHash(typed);
  if (codeHash === null) return WRONG;
  const admission = await admit("recovery");
  if (!admission.allowed) {
    return { status: "refused", refusal: admission.refusal };
  }
  const change = { place, at: now() };
  if (!(await twoStep.spendRecoveryCode(userId, codeHash, change))) {
    return WRONG;
  }
  await admission.passed();
  return { status: "right" };
}

/**
 * Checks a code and spends it.
 *
 * @throws when the store fails: nobody is then let in
 */
export async function checkCode<Refusal>(
  ports: CodeCheckPorts,
  claim: CodeClaim<Refusal>
): Promise<CodeOutcome<Refusal>> {
  const factor = await ports.twoStep.factorOf(claim.userId);
  if (!factor?.confirmedAt) return { status: "off" };
  // Apps show their code in two groups, which a paste may keep.
  const typed = claim.typed.replace(/\s/g, "");
  return isAppCode(typed)
    ? byApp({ ...claim, typed }, factor, ports)
    : byRecoveryCode(claim, ports);
}
