/**
 * The port a sensitive action reads an account's credentials through, to know
 * what its owner can prove themselves with.
 *
 * Identity context, application. `prisma-credentials-store.ts` is the
 * PostgreSQL adapter.
 *
 * @module auth/reauthentication/credentials-store
 */

/** What the server knows to check that the caller is the account's owner. */
export interface AccountCredentials {
  readonly email: string;
  /** Null for an account that signs in with Google only. */
  readonly passwordHash: string | null;
}

/** Where credentials are read. */
export interface CredentialsStore {
  /** @returns the account's credentials, or null when no account has that id */
  readonly credentialsOf: (
    userId: string
  ) => Promise<AccountCredentials | null>;
}
