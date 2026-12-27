/**
 * Deletes an account once the caller has shown that it is theirs (I-38
 * requirement 6.1, I-61 requirement 2.2).
 *
 * Players context, application. A session alone proves too little for something
 * that cannot be undone: a browser left open, or a stolen cookie, has one. An
 * account with a password needs that password. An account without one signs in
 * with Google, so it needs a sign-in of the last ten minutes.
 *
 * @module account-deletion/delete-account
 */
import type { AttemptAdmission } from "@/lib/auth/password-attempt";
import { isRecentSignIn } from "@/lib/auth/recent-sign-in";
import type { AccountCredentials, AccountStore } from "./account-store";

/** What the deletion needs from the outside. */
export interface AccountDeletionPorts {
  readonly store: AccountStore;
  /** Counts one password attempt, with sign-in's counters, or refuses it. */
  readonly admitAttempt: (email: string) => Promise<AttemptAdmission>;
  /** Compares a password with a stored hash, as sign-in does. */
  readonly passwordMatches: (
    password: string,
    storedHash: string
  ) => Promise<boolean>;
  /** The time, in milliseconds since 1970. */
  readonly now: () => number;
}

/** Who asks, and what they show for it. */
export interface OwnershipClaim {
  /** The signed-in account, from the session only. */
  readonly userId: string;
  /** The password typed for this deletion. */
  readonly password?: string;
  /** When the session was opened by a sign-in, if it says so. */
  readonly signedInAt?: number;
}

/** Why the caller has not shown that the account is theirs. */
type Refusal =
  | { readonly status: "password-required" }
  | { readonly status: "wrong-password" }
  | { readonly status: "too-many-attempts"; readonly retryAfterMs: number }
  /** An account without a password, whose sign-in is too old. */
  | { readonly status: "sign-in-again" };

/** What became of the account. Only `deleted` has changed anything. */
export type AccountDeletionOutcome =
  | {
      readonly status: "deleted";
      /** The share links that went with it, whose cached pages must go too. */
      readonly shareTokens: readonly string[];
    }
  | Refusal;

/** What an account's owner must do before the deletion. */
export type OwnershipProof =
  | "password"
  /** Nothing more: they signed in a moment ago. */
  | "signed-in-recently"
  | "sign-in-again";

const ALREADY_DELETED: AccountDeletionOutcome = {
  status: "deleted",
  shareTokens: [],
};

/**
 * Checks the claim, then deletes the account and everything it owns.
 *
 * An account that is already gone counts as deleted, so a repeated request is
 * harmless.
 *
 * @throws when the store fails; the account is then still whole
 */
export async function deleteAccount(
  ports: AccountDeletionPorts,
  claim: OwnershipClaim
): Promise<AccountDeletionOutcome> {
  const credentials = await ports.store.credentialsOf(claim.userId);
  if (credentials === null) return ALREADY_DELETED;

  const refusal = await refusalOf(ports, credentials, claim);
  if (refusal) return refusal;

  const erased = await ports.store.erase(claim.userId);
  return erased === null ? ALREADY_DELETED : { status: "deleted", ...erased };
}

/**
 * What the account page asks for before it offers the deletion. The deletion
 * checks again by itself.
 */
export async function ownershipProofOf(
  { store, now }: Pick<AccountDeletionPorts, "store" | "now">,
  { userId, signedInAt }: Omit<OwnershipClaim, "password">
): Promise<OwnershipProof> {
  const credentials = await store.credentialsOf(userId);
  if (credentials === null) return "sign-in-again";
  if (credentials.passwordHash !== null) return "password";
  return isRecentSignIn(signedInAt, now())
    ? "signed-in-recently"
    : "sign-in-again";
}

/** Why the claim does not show whose account it is, or null when it does. */
async function refusalOf(
  ports: AccountDeletionPorts,
  { email, passwordHash }: AccountCredentials,
  { password, signedInAt }: OwnershipClaim
): Promise<Refusal | null> {
  if (passwordHash === null) {
    return isRecentSignIn(signedInAt, ports.now())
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
