/**
 * A sign-in whose first step passed and whose second is awaited (I-61
 * requirement 4.4), and the port it is kept through.
 *
 * Identity context, application. `prisma-pending-store.ts` is the PostgreSQL
 * adapter and `testing/in-memory-pending-store.ts` the fake; both pass the
 * contract in `testing/pending-store-contract.ts`.
 *
 * It is no session: it opens nothing but the second step, in the one browser
 * that holds its token.
 *
 * @module auth/two-step/pending-sign-in
 */
import { createHash } from "node:crypto";

/** How long the player has to give the second step. The texts of `auth.twoStep` say it too. */
export const PENDING_LASTS_MS = 5 * 60_000;
/** How many codes one pending sign-in may try. */
export const PENDING_ATTEMPTS = 5;

/** The first steps that ask for a second one. */
export const FIRST_STEPS = ["password", "google"] as const;

/** One of {@link FIRST_STEPS}. */
export type FirstStep = (typeof FIRST_STEPS)[number];

/** What the first step proved. */
export interface FirstStepPassed {
  readonly userId: string;
  readonly method: FirstStep;
  /** Set by a password known from a leak (`leaked-passwords/leaked-hash.ts`). */
  readonly leakedHashMark: string | null;
}

/** A pending sign-in to keep. */
export interface PendingSignIn extends FirstStepPassed {
  readonly tokenHash: string;
  readonly expiresAt: Date;
}

/** The account a pending sign-in would open, as Auth.js's sign-in needs it. */
export interface PendingHolder {
  readonly id: string;
  readonly email: string;
  readonly name: string | null;
  readonly image: string | null;
}

/** Where pending sign-ins are kept. Every call rejects when the store fails. */
export interface PendingStore {
  /** Keeps one, and deletes some that have expired, of any account. */
  readonly open: (pending: PendingSignIn, now: Date) => Promise<void>;
  /** @returns whose sign-in it is, or null: none, expired, or no attempt left */
  readonly holderOf: (
    tokenHash: string,
    now: Date
  ) => Promise<PendingHolder | null>;
  /** Takes one of the attempts. @returns false when none was left */
  readonly takeAttempt: (tokenHash: string, now: Date) => Promise<boolean>;
  /** Deletes it. @returns what the first step proved, to one caller only */
  readonly close: (
    tokenHash: string,
    now: Date
  ) => Promise<FirstStepPassed | null>;
}

/** What the database keeps of a token: a stolen backup holds no pending sign-in. */
export function pendingTokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
