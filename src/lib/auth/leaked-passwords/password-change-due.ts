/**
 * What the Auth.js token says when the player signed in with a leaked password
 * (I-61 requirement 5.4): the session then opens the change of password and
 * nothing else, until the password is another one.
 *
 * Identity context. Pure, and safe on the Edge runtime, where the middleware
 * sends such a session to {@link PASSWORD_CHANGE_PATH}.
 *
 * The token holds a mark of the hash that has to go, not a mere "yes". The
 * limit therefore ends by itself, on every device, as soon as the account has
 * another hash, whoever stored it; and the database needs no column for it.
 * `leaked-hash.ts` compares the two.
 *
 * @module auth/leaked-passwords/password-change-due
 */
import type { JWT } from "next-auth/jwt";

/** The page such a session is sent to, without its locale. */
export const PASSWORD_CHANGE_PATH = "/auth/change-password";

/** The mark of the leaked hash, or undefined for a session without a limit. */
export function leakedHashMarkOf(token: JWT): string | undefined {
  const { leakedHashMark } = token;
  return typeof leakedHashMark === "string" ? leakedHashMark : undefined;
}

/** Limits the session until the account's hash no longer has this mark. */
export function markPasswordChangeDue(token: JWT, leakedHashMark: string) {
  token.leakedHashMark = leakedHashMark;
}

/** Ends the limit. */
export function clearPasswordChangeDue(token: JWT): void {
  delete token.leakedHashMark;
}

/**
 * Whether a session under the limit may open this page: the sign-in pages, the
 * change itself among them, and the report form, for a player who is stuck.
 *
 * @param pathname - the path without its locale prefix
 */
export function isOpenWhilePasswordChangeDue(pathname: string): boolean {
  return pathname.startsWith("/auth/") || pathname === "/report-problem";
}
