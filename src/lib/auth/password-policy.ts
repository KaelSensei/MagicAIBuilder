/**
 * What a new password must be: 12 to 128 characters, and nothing else (I-61
 * requirements 5.1 and 5.2). No rule on its content.
 *
 * Identity context, pure: the sign-up form and its route both read it. It is
 * for NEW passwords only. Sign-in must not use it, since accounts from before
 * this rule hold passwords of 8 characters.
 *
 * @module auth/password-policy
 */

/** The fewest characters a new password may have. */
export const MIN_PASSWORD_CHARACTERS = 12;

/** The most characters a new password may have. All of them are checked at sign-in. */
export const MAX_PASSWORD_CHARACTERS = 128;

/**
 * Whether a new password has an accepted length.
 *
 * Each Unicode code point counts as one character, as NIST SP 800-63B-4
 * section 3.1.1.2 asks (https://pages.nist.gov/800-63-4/sp800-63b.html), so an
 * emoji is one and not the two units a JavaScript string holds it in. The
 * password is not trimmed or normalised: it is stored as it was typed.
 */
export function hasNewPasswordLength(password: string): boolean {
  const characters = Array.from(password).length;
  return (
    characters >= MIN_PASSWORD_CHARACTERS &&
    characters <= MAX_PASSWORD_CHARACTERS
  );
}
