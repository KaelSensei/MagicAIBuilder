/**
 * The port an account's password hash is replaced through.
 *
 * Identity context, application. `prisma-password-hash-store.ts` is the
 * PostgreSQL adapter and `testing/in-memory-password-hash-store.ts` the fake;
 * both pass the contract in `testing/password-hash-store-contract.ts`.
 *
 * @module auth/password-hash-store
 */

/** One replacement of an account's hash. */
export interface HashReplacement {
  readonly userId: string;
  /** The hash the caller read. */
  readonly currentHash: string;
  readonly newHash: string;
}

/** Where password hashes are kept. */
export interface PasswordHashStore {
  /**
   * Stores `newHash`, but only while the account still has `currentHash`: a
   * password changed in the meantime is never overwritten. It does not count
   * as an edit of the account.
   *
   * @returns whether the hash was replaced; false when the account has another
   *   one by now, or is gone
   * @throws when the store fails
   */
  readonly replaceHash: (replacement: HashReplacement) => Promise<boolean>;
}
