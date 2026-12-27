/**
 * How long a proof of who is at the browser counts, before a sensitive action
 * asks for a new one (I-61 requirement 2.1).
 *
 * Identity context. Pure: pages and routes both ask it.
 *
 * @module auth/recent-proof
 */

/** Ten minutes, as I-61 requirement 2.1 sets. The texts of `settings.reauth` and `settings.account.deletion` say it too. */
export const PROOF_LASTS_MS = 10 * 60_000;

/**
 * @param provenAt - when the account's owner last signed in or gave their
 *   password in this session, in milliseconds since 1970; undefined for a
 *   session that does not say
 * @param now - the time to compare with
 */
export function isRecentProof(
  provenAt: number | undefined,
  now: number
): boolean {
  if (provenAt === undefined) return false;
  const age = now - provenAt;
  return age >= 0 && age < PROOF_LASTS_MS;
}
