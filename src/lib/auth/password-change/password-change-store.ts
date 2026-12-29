/**
 * The port a change of password is stored through: the new hash, the end of the
 * other sessions and the line of the security log, together or not at all.
 *
 * Identity context, application. `prisma-password-change-store.ts` is the
 * PostgreSQL adapter and `testing/in-memory-password-change-store.ts` the fake;
 * both pass the contract in `testing/password-change-store-contract.ts`.
 *
 * @module auth/password-change/password-change-store
 */
import type { HashReplacement } from "@/lib/auth/password-hash-store";
import type {
  SessionKey,
  SignInPlace,
} from "@/lib/auth/session-registry/session-store";

/** Where the player is: what a line of the security log says of it. */
export type ChangePlace = Omit<SignInPlace, "deviceId">;

/** One change to store. */
export interface PasswordChange extends HashReplacement, SessionKey {
  /** Whether every session but `sid` ends with the old password. */
  readonly endOtherSessions: boolean;
  readonly place: ChangePlace;
  readonly at: Date;
}

/** What was stored. */
export interface StoredPasswordChange {
  /** How many other sessions ended. */
  readonly ended: number;
}

/** Where a change of password is stored. */
export interface PasswordChangeStore {
  /**
   * Stores the change, but only while the account still has `currentHash`.
   *
   * @returns null when the account has another hash by now, or is gone;
   *   nothing is then written
   * @throws when a write fails; none of them then stays
   */
  readonly store: (
    change: PasswordChange
  ) => Promise<StoredPasswordChange | null>;
}
