/**
 * What every `SecurityLog` must do, as cases any adapter's test file runs.
 *
 * @module auth/security-log/testing/security-log-contract
 */
import { expect } from "vitest";
import type {
  SecurityEvent,
  SecurityLog,
} from "@/lib/auth/security-log/security-log";

/** A log under test, with a way to fill it. */
export interface SecurityLogHarness {
  readonly log: SecurityLog;
  /** @returns the id of a new account */
  readonly seedAccount: () => Promise<string>;
  readonly deleteAccount: (userId: string) => Promise<void>;
}

/** One promise of the port. */
export interface SecurityLogCase {
  readonly name: string;
  readonly run: (harness: SecurityLogHarness) => Promise<void>;
}

const FIRST = new Date("2001-01-01T10:00:00.000Z");
const SECOND = new Date("2001-01-01T12:00:00.123Z");
const THIRD = new Date("2001-01-02T10:00:00.000Z");

function aSignIn(at: Date): SecurityEvent {
  return {
    type: "sign-in",
    method: "google",
    browser: "firefox",
    os: null,
    country: "FR",
    at,
  };
}

/** The cases every adapter runs. The dates are old, so that `forget` meets no other row. */
export const SECURITY_LOG_CONTRACT_CASES: readonly SecurityLogCase[] = [
  {
    name: "gives back the latest lines, the newest first, as they were written",
    run: async ({ log, seedAccount }) => {
      const userId = await seedAccount();
      for (const at of [SECOND, FIRST, THIRD]) {
        await log.record(userId, aSignIn(at));
      }

      expect(await log.latest(userId, FIRST, 10)).toEqual(
        [THIRD, SECOND, FIRST].map(aSignIn)
      );
      expect(await log.latest(userId, SECOND, 10)).toHaveLength(2);
      expect(await log.latest(userId, FIRST, 1)).toEqual([aSignIn(THIRD)]);
    },
  },
  {
    name: "shows an account its own lines only",
    run: async ({ log, seedAccount }) => {
      const userId = await seedAccount();
      await log.record(await seedAccount(), aSignIn(FIRST));

      expect(await log.latest(userId, FIRST, 10)).toEqual([]);
    },
  },
  {
    name: "forgets the lines from before a date, and no other",
    run: async ({ log, seedAccount }) => {
      const userId = await seedAccount();
      await log.record(userId, aSignIn(FIRST));
      await log.record(userId, aSignIn(SECOND));

      await log.forget(SECOND);

      expect(await log.latest(userId, FIRST, 10)).toEqual([aSignIn(SECOND)]);
    },
  },
  {
    name: "forgets every line of a deleted account",
    run: async ({ log, seedAccount, deleteAccount }) => {
      const userId = await seedAccount();
      await log.record(userId, aSignIn(FIRST));

      await deleteAccount(userId);

      expect(await log.latest(userId, FIRST, 10)).toEqual([]);
    },
  },
];
