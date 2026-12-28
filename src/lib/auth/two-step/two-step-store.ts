/**
 * The port of an account's two-step sign-in: the app it added and its recovery
 * codes (I-61 requirements 4.2 to 4.5).
 *
 * Identity context, application. `prisma-two-step-store.ts` is the PostgreSQL
 * adapter and `testing/in-memory-two-step-store.ts` the fake; both pass the
 * contract in `testing/two-step-store-contract.ts`.
 *
 * What serves once is spent by the store, in the statement that checks it: two
 * requests at the same time cannot both have it.
 *
 * @module auth/two-step/two-step-store
 */
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import type { SessionKey } from "@/lib/auth/session-registry/session-store";
import type { SealedSecret } from "./secret-box";

/** The app of an account. */
export interface StoredFactor extends SealedSecret {
  /** When a first code proved the app right; null while it is being added. */
  readonly confirmedAt: Date | null;
}

/** What Settings → Security shows. */
export interface TwoStepStatus {
  readonly isOn: boolean;
  /** Recovery codes not used yet. */
  readonly recoveryCodesLeft: number;
}

/** What happened, where and when, for the security log. */
export interface Change {
  readonly place: ChangePlace;
  readonly at: Date;
}

/** A step whose code was right, to spend. */
export interface StepToSpend {
  readonly userId: string;
  /** The secret the code was checked with, as it was read. */
  readonly secretCiphertext: string;
  readonly step: number;
  /** The same secret closed with the newest key, when it was closed with an older one. */
  readonly resealed: SealedSecret | null;
}

/** Turning two-step on: the first code was right. */
export interface Confirmation extends SessionKey, Change {
  readonly secretCiphertext: string;
  /** The step of the first code, spent with it. */
  readonly step: number;
  readonly codeHashes: readonly string[];
  readonly endOtherSessions: boolean;
}

/** Turning two-step off. */
export interface TurningOff extends SessionKey, Change {
  readonly endOtherSessions: boolean;
}

/** Where two-step sign-in is kept. Every call rejects when the store fails. */
export interface TwoStepStore {
  /** The account's app, or null: none, or no table for it yet. */
  readonly factorOf: (userId: string) => Promise<StoredFactor | null>;
  /** @returns null when the tables do not exist yet */
  readonly statusOf: (userId: string) => Promise<TwoStepStatus | null>;
  /**
   * Keeps the secret of an app being added, over one that was never confirmed.
   *
   * @returns `not-ready` when the tables do not exist yet
   */
  readonly begin: (
    userId: string,
    secret: SealedSecret,
    at: Date
  ) => Promise<"begun" | "already-on" | "not-ready">;
  /**
   * Turns two-step on, with its recovery codes, its line in the log and the end
   * of the other sessions, or none of them.
   *
   * @returns `ended`: how many other sessions ended; null when that secret is
   *   no longer the one being added
   */
  readonly confirm: (
    confirmation: Confirmation
  ) => Promise<{ readonly ended: number } | null>;
  /** @returns whether the step was still to be spent: later than any other, for that secret */
  readonly spendStep: (step: StepToSpend) => Promise<boolean>;
  /** Spends a recovery code and logs it. @returns false for one used, void or unknown */
  readonly spendRecoveryCode: (
    userId: string,
    codeHash: string,
    change: Change
  ) => Promise<boolean>;
  /** Replaces every recovery code and logs it. @returns false when two-step is off */
  readonly renewRecoveryCodes: (
    userId: string,
    codeHashes: readonly string[],
    change: Change
  ) => Promise<boolean>;
  /**
   * Deletes the app, the recovery codes and every sign-in that waits for a
   * second step, and logs it.
   *
   * @returns `ended`: how many other sessions ended; null when it was off
   */
  readonly turnOff: (
    request: TurningOff
  ) => Promise<{ readonly ended: number } | null>;
}
