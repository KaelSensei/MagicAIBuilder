/**
 * The port of what each account has seen of the release notes (I-52 slice 7):
 * one version per account, which only moves forward.
 *
 * Site context, application. `prisma-seen-release-store.ts` is the PostgreSQL
 * adapter and `testing/in-memory-seen-release-store.ts` the fake; both pass the
 * contract in `testing/seen-release-store-contract.ts`.
 *
 * @module whats-new/seen-release-store
 */
/** What the page has shown an account. */
export interface SeenRelease {
  /** The newest version; null before the first visit. */
  readonly seenVersion: string | null;
}

/** A version the page showed. */
export interface ShownRelease {
  readonly version: string;
  /** Every version older than it: the only ones it may replace. */
  readonly olderVersions: readonly string[];
}

/** Where the versions seen are kept. Every call rejects when the store fails. */
export interface SeenReleaseStore {
  /** @returns null when nothing can be said: the table does not exist yet */
  readonly read: (userId: string) => Promise<SeenRelease | null>;
  /**
   * Keeps the version unless the account has already seen it or a newer one.
   * Does nothing while the table does not exist.
   */
  readonly markSeen: (userId: string, shown: ShownRelease) => Promise<void>;
}
