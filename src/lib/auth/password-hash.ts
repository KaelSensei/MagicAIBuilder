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
