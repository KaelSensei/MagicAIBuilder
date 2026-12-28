/**
 * The port challenges are kept behind.
 *
 * Identity context, application. `prisma-challenge-store.ts` is the PostgreSQL
 * adapter and `testing/in-memory-challenge-store.ts` the fake; both pass the
 * contract in `testing/challenge-store-contract.ts`.
 *
 * @module auth/passkeys/challenge-store
 */
import type { StoredChallenge } from "./challenge";

/** Where challenges wait for their answer. Every call rejects when the store fails. */
export interface ChallengeStore {
  /**
   * Keeps a challenge, and forgets some that nobody answered in time.
   *
   * @returns false when the table does not exist yet: the site runs before its
   *   migration
   */
  readonly issue: (challenge: StoredChallenge, now: Date) => Promise<boolean>;
  /**
   * Takes a challenge out, for good: of two answers sent at once, one gets it.
   *
   * @returns null for a challenge never sent, or already answered, and while
   *   the table does not exist yet
   */
  readonly consume: (challenge: string) => Promise<StoredChallenge | null>;
}
