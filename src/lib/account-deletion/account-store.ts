/**
 * The port an account is deleted through.
 *
 * Players context, application. `prisma-account-store.ts` is the PostgreSQL
 * adapter and `testing/in-memory-account-store.ts` the fake; both pass the
 * contract in `testing/account-store-contract.ts`.
 *
 * @module account-deletion/account-store
 */

/** What the server knows to check that the caller is the account's owner. */
export interface AccountCredentials {
  readonly email: string;
  /** Null for an account that signs in with Google only. */
  readonly passwordHash: string | null;
}

/** What outlives the rows of a deleted account for a while. */
export interface ErasedAccount {
  /** The tokens of its live share links, whose cached pages the caller purges. */
  readonly shareTokens: readonly string[];
}

/** Where accounts are kept. */
export interface AccountStore {
  /** @returns the account's credentials, or null when no account has that id */
  readonly credentialsOf: (
    userId: string
  ) => Promise<AccountCredentials | null>;
  /**
   * Deletes the account and everything it owns, in one transaction: all of the
   * following happens, or none of it.
   *
   * - Every row the account owns goes, its comments and its decks included.
   * - Another player's reply to one of its comments stays. It moves up to the
   *   nearest comment above that stays, or to the top of the discussion.
   * - Another player's copy of one of its decks stays, without the account's
   *   name.
   * - Neither change marks the other player's row as edited.
   * - A report it filed stays with the moderators, without its reporter (I-38
   *   requirement 3.5): the foreign key does it.
   * - A moderator's decision about its content, or one it took as a moderator,
   *   stays without the account, by the same rule.
   *
   * @returns null when no account has that id: it was deleted already
   * @throws when the store fails; the account is then still whole
   */
  readonly erase: (userId: string) => Promise<ErasedAccount | null>;
}
