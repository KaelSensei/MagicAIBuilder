/**
 * The port passwords are hashed and checked through.
 *
 * Identity context, application. `password-hash.ts` is the adapter and
 * `testing/fake-password-hasher.ts` the fake; both pass the contract in
 * `testing/password-hasher-contract.ts`.
 *
 * @module auth/password-hasher
 */

/** Turns passwords into hashes, and checks one against the other. */
export interface PasswordHasher {
  /**
   * @returns a new hash of the whole password, which names its own algorithm
   *   and settings. Two calls never answer the same hash.
   */
  readonly hash: (password: string) => Promise<string>;
  /**
   * Whether `password` is the one behind `storedHash`.
   *
   * The work done is the same for every account, and for none: answering
   * sooner would reveal by the time taken which addresses have a password.
   *
   * @param storedHash - the account's hash, or null when it has no password or
   *   there is no account; the answer is then false
   */
  readonly matches: (
    password: string,
    storedHash: string | null
  ) => Promise<boolean>;
  /**
   * Whether `storedHash` should be replaced by a new hash of `password`, which
   * just matched it: it was made in an older way, and it proves that this is
   * the account's whole password.
   */
  readonly shouldReplace: (storedHash: string, password: string) => boolean;
}
