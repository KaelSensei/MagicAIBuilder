/**
 * The port the session registry is kept behind.
 *
 * Identity context, application. `prisma-session-store.ts` is the PostgreSQL
 * adapter and `testing/in-memory-session-store.ts` the fake; both pass the
 * contract in `testing/session-store-contract.ts`.
 *
 * @module auth/session-registry/session-store
 */
import type { SessionRecord } from "./session-lifetime";

/** The account's own columns that a signed-in request reads. */
export interface SessionAccount {
  readonly id: string;
  readonly name: string | null;
  readonly email: string;
  readonly image: string | null;
  readonly createdAt: Date;
  readonly onboardingDone: boolean;
}

/** The ways to sign in. */
export const SIGN_IN_METHODS = ["password", "google", "passkey"] as const;

/** One of {@link SIGN_IN_METHODS}: how the player signed in. */
export type SignInMethod = (typeof SIGN_IN_METHODS)[number];

/** Why a session ended before its time. */
export type RevocationReason =
  | "signed-out"
  /** From Settings → Security, on another device. */
  | "ended-by-player"
  /** The same browser signed in again: no cookie of it names the old one. */
  | "replaced";

/** Which session, of which account. */
export interface SessionKey {
  readonly userId: string;
  readonly sid: string;
}

/** Where the player signed in from: never an IP address or a full user agent. */
export interface SignInPlace {
  readonly browser: string | null;
  readonly os: string | null;
  /** Two letters (ISO 3166-1), as the host's edge tells it. */
  readonly country: string | null;
  /** The browser, under a name that means nothing for another account. */
  readonly deviceId: string | null;
}

/** A session to write. */
export interface NewSession extends SessionKey, SignInPlace {
  /** Null for a session opened before the registry: nothing says how. */
  readonly method: SignInMethod | null;
  readonly createdAt: Date;
  readonly absoluteExpiresAt: Date;
  /** When the account's owner last proved to be there. */
  readonly reauthenticatedAt: Date | null;
}

/** The row of a session, as a check reads it. */
export interface CheckedSession extends SessionRecord {
  readonly reauthenticatedAt: Date | null;
}

/** A session as its owner sees it: neither its name nor the browser's. */
export interface OwnSession extends Omit<SignInPlace, "deviceId"> {
  /** The row's id, which opens nothing. */
  readonly id: string;
  /** The session that asked for the list. */
  readonly isCurrent: boolean;
  readonly method: SignInMethod | null;
  readonly createdAt: Date;
  readonly lastSeenAt: Date;
}

/** What one read says about a session. */
export interface FoundSession {
  readonly account: SessionAccount;
  /**
   * The row; null when the account has no such session. `"no-registry"` when
   * the table does not exist yet: the site runs before its migration.
   */
  readonly record: CheckedSession | null | "no-registry";
}

/** Where sessions are kept. Every call rejects when the store fails. */
export interface SessionStore {
  /**
   * Reads the account and its session together.
   *
   * @returns null when the account is gone
   */
  readonly find: (key: SessionKey) => Promise<FoundSession | null>;
  /** Writes a session, last seen when it was created. A `sid` already there stays as it is. */
  readonly open: (session: NewSession) => Promise<void>;
  /** Notes that the session was used at `now`, unless it says so already. */
  readonly touch: (key: SessionKey, now: Date) => Promise<void>;
  /**
   * Notes that the account's owner proved to be there at `now`.
   *
   * @returns false when nothing could be noted: the session has no row, or was
   *   ended, or the table does not exist yet
   */
  readonly prove: (key: SessionKey, now: Date) => Promise<boolean>;
  /** Ends the session for good. One already ended keeps its date and reason. */
  readonly revoke: (
    key: SessionKey,
    reason: RevocationReason,
    now: Date
  ) => Promise<void>;
  /** Ends the account's other sessions on one browser, which signed in again. */
  readonly replace: (
    key: SessionKey,
    deviceId: string,
    now: Date
  ) => Promise<void>;
  /**
   * The account's sessions that stand at `now`: the one that asks first, then
   * the last used first.
   *
   * @returns null when the table does not exist yet
   */
  readonly listLive: (
    key: SessionKey,
    now: Date
  ) => Promise<readonly OwnSession[] | null>;
  /**
   * Ends the account's sessions that stand at `now`, but never the one that
   * asks, and notes each in the security log, all in one statement. While the
   * log's table does not exist, the sessions end without a line.
   *
   * @param only - the row's id of the one session to end; all without it
   * @returns how many were ended
   */
  readonly endOthers: (
    key: SessionKey,
    now: Date,
    only?: string
  ) => Promise<number>;
  /** Deletes some rows whose session reached its absolute limit before `before`. */
  readonly forgetExpired: (before: Date) => Promise<void>;
}
