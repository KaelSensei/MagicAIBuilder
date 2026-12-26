/**
 * How recent a sign-in must be to stand for a password before an irreversible
 * action (I-61 requirements 2.1 and 2.2), for accounts that have none.
 *
 * Identity context. Pure: the page and the route both ask it.
 *
 * @module auth/recent-sign-in
 */

/** Ten minutes, the window of I-61 requirement 2.1. The texts of `settings.account.deletion` say it too. */
export const RECENT_SIGN_IN_MS = 10 * 60_000;

/**
 * @param signedInAt - when the session was opened by a sign-in, in
 *   milliseconds since 1970; undefined for a session that does not say
 * @param now - the time to compare with
 */
export function isRecentSignIn(
  signedInAt: number | undefined,
  now: number
): boolean {
  if (signedInAt === undefined) return false;
  const age = now - signedInAt;
  return age >= 0 && age < RECENT_SIGN_IN_MS;
}
