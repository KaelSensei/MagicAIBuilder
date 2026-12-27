/**
 * Decides at sign-in whether a session waits for a change of password, and
 * later whether it still does (I-61 requirement 5.4).
 *
 * Identity context, application, server only.
 *
 * @module auth/leaked-passwords/leaked-hash
 */
import "server-only";
import { createHash } from "node:crypto";
import type { JWT } from "next-auth/jwt";
import type { CredentialsStore } from "@/lib/auth/reauthentication/credentials-store";
import type { SecurityLog } from "@/lib/auth/security-log/security-log";
import type { LeakedPasswords } from "./leaked-passwords";
import {
  clearPasswordChangeDue,
  leakedHashMarkOf,
} from "./password-change-due";

/** What the decision needs from the outside. */
export interface LeakedSignInPorts {
  readonly leakedPasswords: LeakedPasswords;
  readonly log: Pick<SecurityLog, "latest">;
  readonly now: () => Date;
}

/** A password that just proved right. */
export interface LeakedSignIn {
  readonly userId: string;
  readonly password: string;
  /** The hash it matched. */
  readonly storedHash: string;
}

/** A name for a stored hash that says nothing of it. It stays in the encrypted token. */
function markOf(storedHash: string): string {
  return createHash("sha256").update(storedHash).digest("hex");
}

/**
 * Whether the player could change the password now. The change writes to the
 * sessions and to the log, whose table came last: where its migration has not
 * run, asking for a change would lock the player out.
 */
async function canChangePassword(
  { log, now }: LeakedSignInPorts,
  userId: string
): Promise<boolean> {
  try {
    return (await log.latest(userId, now(), 1)) !== null;
  } catch {
    return false;
  }
}

/**
 * The mark of a hash whose password is known from a public leak.
 *
 * Only for a password that proved right: the time this takes and what follows
 * are then seen by the account's owner, or by someone who has the password.
 *
 * @returns undefined when the password is not known from a leak, or cannot be
 *   changed now
 */
export async function leakedHashMark(
  ports: LeakedSignInPorts,
  { userId, password, storedHash }: LeakedSignIn
): Promise<string | undefined> {
  if (!(await ports.leakedPasswords.includes(password))) return undefined;
  return (await canChangePassword(ports, userId))
    ? markOf(storedHash)
    : undefined;
}

/**
 * Whether the account still has the hash of that mark.
 *
 * @throws when the store does not answer
 */
export async function isPasswordChangeDue(
  credentials: CredentialsStore,
  userId: string,
  mark: string | undefined
): Promise<boolean> {
  if (mark === undefined) return false;
  const passwordHash = (await credentials.credentialsOf(userId))?.passwordHash;
  return typeof passwordHash === "string" && markOf(passwordHash) === mark;
}

/**
 * Takes the limit out of a token about to be issued again, once the password
 * is another one: the middleware, which cannot ask the database, then lets the
 * session through. When the store fails, the limit stays until the next time.
 */
export async function liftPasswordChange(
  credentials: CredentialsStore,
  token: JWT
): Promise<JWT> {
  const mark = leakedHashMarkOf(token);
  if (mark === undefined || typeof token.id !== "string") return token;
  const isDue = await isPasswordChangeDue(credentials, token.id, mark).catch(
    () => true
  );
  if (!isDue) clearPasswordChangeDue(token);
  return token;
}
