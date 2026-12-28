/**
 * Whether the caller has shown that the account is theirs (I-61 requirement
 * 2.2): the one check behind every sensitive action.
 *
 * Identity context, application. A session alone proves too little: a browser
 * left open, or a stolen cookie, has one. An account with a password gives that
 * password, and a code of its second step when it has one. One without signs in
 * with Google, so it needs a recent sign-in, which took the second step.
 *
 * @module auth/reauthentication/prove-ownership
 */
import type { AttemptAdmission } from "@/lib/auth/password-attempt";
import { isRecentProof } from "@/lib/auth/recent-proof";
import type { CodeProof, CodeRefusal } from "@/lib/auth/two-step/code-refusal";
import type { AccountCredentials } from "./credentials-store";

/** What the check needs from the outside. */
export interface OwnershipPorts {
  /** Counts one password attempt, with sign-in's counters, or refuses it. */
  readonly admitAttempt: (email: string) => Promise<AttemptAdmission>;
  /** Compares a password with a stored hash, as sign-in does. */
  readonly passwordMatches: (
    password: string,
    storedHash: string
  ) => Promise<boolean>;
  /** Why the account's second step is not passed, or null (`code-refusal.ts`). */
  readonly codeRefusal: (proof: CodeProof) => Promise<CodeRefusal | null>;
  /** The time, in milliseconds since 1970. */
  readonly now: () => number;
}

/** Who asks, and what they show for it. */
export interface OwnershipClaim {
  /** The signed-in account, from the session only. */
  readonly userId: string;
  /** The password typed for this action. */
  readonly password?: string;
  /** The code typed for this action, of an account with two-step on. */
  readonly code?: string;
  /** When the owner last proved to be there in this session, if it says so. */
  readonly provenAt?: number;
}

/** Why the caller has not shown that the account is theirs. */
export type OwnershipRefusal =
  | { readonly status: "password-required" }
  | { readonly status: "wrong-password" }
  | { readonly status: "too-many-attempts"; readonly retryAfterMs: number }
  /** An account without a password, whose sign-in is too old. */
  | { readonly status: "sign-in-again" }
  | CodeRefusal;

/** What an account's owner can prove themselves with, as a refusal names it. */
export type ProofNeeded = "password-required" | "sign-in-again";

/** The proof an account can give now: its password, or a new Google sign-in. */
export function proofNeededBy(
  credentials: AccountCredentials | null
): ProofNeeded {
  const passwordHash = credentials?.passwordHash ?? null;
  return passwordHash === null ? "sign-in-again" : "password-required";
}

/**
 * Checks a claim made for this very action. An account with a password must
 * give it, however recent its last proof; a recent proof spares only the code.
 *
 * @returns why the claim does not show whose account it is, or null when it does
 */
export async function ownershipRefusal(
  ports: OwnershipPorts,
  credentials: AccountCredentials,
  claim: OwnershipClaim
): Promise<OwnershipRefusal | null> {
  const refusal = await passwordRefusal(ports, credentials, claim);
  if (refusal || credentials.passwordHash === null) return refusal;
  // Last: a code serves once, so a wrong password must not spend it.
  const { userId, code, provenAt } = claim;
  const { email } = credentials;
  return ports.codeRefusal({ userId, email, code, provenAt });
}

/** The first half of {@link ownershipRefusal}, for an action with a check of its own before the code. */
export async function passwordRefusal(
  ports: Omit<OwnershipPorts, "codeRefusal">,
  credentials: AccountCredentials,
  { password, provenAt }: Pick<OwnershipClaim, "password" | "provenAt">
): Promise<OwnershipRefusal | null> {
  const { email, passwordHash } = credentials;
  if (passwordHash === null) {
    return isRecentProof(provenAt, ports.now())
      ? null
      : { status: "sign-in-again" };
  }
  if (password === undefined) return { status: "password-required" };

  // Sign-in counts the address in this form.
  const admission = await ports.admitAttempt(email.toLowerCase());
  if (!admission.allowed) {
    const { retryAfterMs } = admission;
    return { status: "too-many-attempts", retryAfterMs };
  }
  if (!(await ports.passwordMatches(password, passwordHash))) {
    return { status: "wrong-password" };
  }
  await admission.passed();
  return null;
}
