/**
 * Changes an account's password for its owner, who gives the current one (I-61
 * requirement 5.6).
 *
 * Identity context, application. However recent the last proof of who is there,
 * the current password is asked: a browser left open must not be enough to take
 * the account. One with two-step on also gives a code, unless it just did.
 *
 * @module auth/password-change/change-password
 */
import type { LeakedPasswords } from "@/lib/auth/leaked-passwords/leaked-passwords";
import type { PasswordHasher } from "@/lib/auth/password-hasher";
import type { CredentialsStore } from "@/lib/auth/reauthentication/credentials-store";
import {
  passwordRefusal,
  type OwnershipPorts,
  type OwnershipRefusal,
} from "@/lib/auth/reauthentication/prove-ownership";
import type { SessionKey } from "@/lib/auth/session-registry/session-store";
import type { ChangePlace, PasswordChangeStore } from "./password-change-store";

/** What the use case needs from the outside. */
export interface PasswordChangePorts extends OwnershipPorts {
  readonly credentials: CredentialsStore;
  readonly hash: PasswordHasher["hash"];
  readonly leakedPasswords: LeakedPasswords;
  readonly changes: PasswordChangeStore;
}

/** What the player asks for. */
export interface PasswordChangeRequest extends SessionKey {
  readonly currentPassword: string;
  /** The code of the second step, when the page asked for it. */
  readonly code?: string;
  /** When the owner last proved to be there in this session. */
  readonly provenAt?: number;
  /** It already follows the rule of `password-policy.ts`. */
  readonly newPassword: string;
  readonly endOtherSessions: boolean;
  readonly place: ChangePlace;
}

/** What came of it. Only `changed` wrote anything. */
export type PasswordChangeOutcome =
  | { readonly status: "changed"; readonly ended: number }
  /** The account signs in with Google only. */
  | { readonly status: "no-password" }
  /** The new password is known from a public leak (requirement 5.3). */
  | { readonly status: "leaked-password" }
  /**
   * The stored hash is not the one the current password was checked against:
   * another request changed the password, or a sign-in renewed its hash.
   */
  | { readonly status: "changed-meanwhile" }
  | OwnershipRefusal;

/**
 * Checks the current password, with sign-in's counters, then the new one, and
 * stores it.
 *
 * @throws when a store fails; the old password then still stands
 */
export async function changePassword(
  ports: PasswordChangePorts,
  request: PasswordChangeRequest
): Promise<PasswordChangeOutcome> {
  const { userId, sid, currentPassword, newPassword } = request;
  const credentials = await ports.credentials.credentialsOf(userId);
  // Deleted since the session was checked: a new sign-in says so.
  if (credentials === null) return { status: "sign-in-again" };
  const { passwordHash } = credentials;
  if (passwordHash === null) return { status: "no-password" };

  const refusal = await passwordRefusal(ports, credentials, {
    password: currentPassword,
  });
  if (refusal) return refusal;
  // Only now: whoever holds a session but not its password learns nothing, and
  // cannot make the site ask about password after password.
  if (await ports.leakedPasswords.includes(newPassword)) {
    return { status: "leaked-password" };
  }
  // Last: a code serves once, so a new password that is refused must not spend it.
  const { email } = credentials;
  const { code, provenAt } = request;
  const step = await ports.codeRefusal({ userId, email, code, provenAt });
  if (step) return step;

  const { endOtherSessions, place } = request;
  const stored = await ports.changes.store({
    userId,
    sid,
    currentHash: passwordHash,
    newHash: await ports.hash(newPassword),
    endOtherSessions,
    place,
    at: new Date(ports.now()),
  });
  return stored === null
    ? { status: "changed-meanwhile" }
    : { status: "changed", ended: stored.ended };
}
