/**
 * The port of an account's security log: what its owner reads in Settings →
 * Security to notice a sign-in that was not theirs (I-61 requirement 9.1).
 *
 * Identity context, application. `prisma-security-log.ts` is the PostgreSQL
 * adapter and `testing/in-memory-security-log.ts` the fake; both pass the
 * contract in `testing/security-log-contract.ts`.
 *
 * The specification also names changes of e-mail. Nothing in the product does
 * these yet.
 *
 * @module auth/security-log/security-log
 */
import type {
  SignInMethod,
  SignInPlace,
} from "@/lib/auth/session-registry/session-store";

const DAY_MS = 24 * 60 * 60_000;

/** How long a line is kept and shown (I-61 requirements 9.1 and 10.3). The texts of `settings.security.events` say it too. */
export const EVENT_RETENTION_MS = 90 * DAY_MS;

/** The oldest line kept at `now`. */
export function oldestEventKept(now: Date): Date {
  return new Date(now.getTime() - EVENT_RETENTION_MS);
}

/**
 * What a line can tell. `session-ended`: ended from Settings → Security, not by
 * signing out. `passkey-refused`: a passkey signed right with a counter that
 * went backwards, so its key may have been copied (requirement 3.3).
 * `email-verified`: Google vouched for the account's address (requirement 6.4).
 * `second-step-failed`: the first step was right and the code was not, so the
 * password, or the Google account, may be in other hands (requirement 4.4).
 */
export const SECURITY_EVENT_TYPES = [
  "sign-in",
  "session-ended",
  "password-changed",
  "passkey-added",
  "passkey-removed",
  "passkey-refused",
  "google-linked",
  "email-verified",
  "two-step-on",
  "two-step-off",
  "recovery-codes-renewed",
  "recovery-code-used",
  "second-step-failed",
] as const;

/** One of {@link SECURITY_EVENT_TYPES}. */
export type SecurityEventType = (typeof SECURITY_EVENT_TYPES)[number];

/** One line: what happened, when, and the session it happened to. */
export interface SecurityEvent extends Omit<SignInPlace, "deviceId"> {
  readonly type: SecurityEventType;
  /** How the player signed in; null for any other line. */
  readonly method: SignInMethod | null;
  readonly at: Date;
}

/** Where the lines are kept. Every call rejects when the log fails. */
export interface SecurityLog {
  readonly record: (userId: string, event: SecurityEvent) => Promise<void>;
  /**
   * The account's latest lines since a date, the newest first.
   *
   * @returns null when the table does not exist yet
   */
  readonly latest: (
    userId: string,
    since: Date,
    atMost: number
  ) => Promise<readonly SecurityEvent[] | null>;
  /** Deletes some lines, of any account, from before a date. */
  readonly forget: (before: Date) => Promise<void>;
}
