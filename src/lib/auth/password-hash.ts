/**
 * The bcrypt settings that sign-up and sign-in must agree on.
 *
 * @module auth/password-hash
 */

/**
 * The bcrypt cost (log2 of the rounds) of every password hash the product
 * stores. Sign-up hashes at this cost.
 */
export const PASSWORD_HASH_COST = 12;

/**
 * What sign-in compares a password against when the address has no stored
 * password: an unknown address, or an account that only uses Google. The
 * comparison then takes as long as a real one, so the response time does not
 * tell which addresses have a password (I-61 requirement 8.6).
 *
 * It is the bcrypt hash of 32 random bytes that nobody kept, so it is safe to
 * publish. It grants nothing: sign-in refuses these addresses whatever the
 * comparison answers. Its cost must equal {@link PASSWORD_HASH_COST}; when
 * that changes, generate a new hash, and rehash each stored password at its
 * owner's next sign-in: an account still at the old cost would answer in
 * another time than an unknown address.
 */
export const DUMMY_PASSWORD_HASH =
  "$2b$12$gBFvMSK3SSbhhAxDo9cPzuE3FGIbINlqcbbsiOBuW6WVr9lWt4BTW";
