/**
 * What every `PasswordChangeStore` must do, as cases any adapter's test file
 * runs.
 *
 * @module auth/password-change/testing/password-change-store-contract
 */
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import type {
  PasswordChange,
  PasswordChangeStore,
} from "@/lib/auth/password-change/password-change-store";
import type { SecurityLog } from "@/lib/auth/security-log/security-log";
import type { SessionStore } from "@/lib/auth/session-registry/session-store";

/** A store under test, with a way to fill it and to look inside. */
export interface PasswordChangeStoreHarness {
  readonly changes: PasswordChangeStore;
  readonly sessions: SessionStore;
  readonly log: SecurityLog;
  /** @returns the id of a new account with this hash */
  readonly seedAccount: (hash: string) => Promise<string>;
  readonly hashOf: (userId: string) => Promise<string | null>;
}

/** One promise of the port. */
export interface PasswordChangeStoreCase {
  readonly name: string;
  readonly run: (harness: PasswordChangeStoreHarness) => Promise<void>;
}

const OPENED = new Date("2026-12-27T10:00:00.000Z");
const CHANGED = new Date("2026-12-27T12:00:00.123Z");
const PLACE = { browser: "firefox", os: "linux", country: "FR" } as const;

/** @returns the name of a new session of the account */
async function openSession(
  { sessions }: PasswordChangeStoreHarness,
  userId: string
): Promise<string> {
  const sid = randomUUID();
  await sessions.open({
    userId,
    sid,
    method: "password",
    browser: "safari",
    os: "ios",
    country: null,
    deviceId: null,
    createdAt: OPENED,
    absoluteExpiresAt: new Date("2027-01-26T10:00:00.000Z"),
    reauthenticatedAt: OPENED,
  });
  return sid;
}

/** An account with the hash "old", signed in here and on a phone. */
export async function seedTwoSessions(harness: PasswordChangeStoreHarness) {
  const userId = await harness.seedAccount("old");
  return {
    userId,
    here: await openSession(harness, userId),
    phone: await openSession(harness, userId),
  };
}

/** Whether a session was ended before its time. */
export async function isEnded(
  { sessions }: PasswordChangeStoreHarness,
  userId: string,
  sid: string
): Promise<boolean> {
  const found = await sessions.find({ userId, sid });
  if (!found?.record || found.record === "no-registry") {
    throw new Error("No such session");
  }
  return found.record.revokedAt !== null;
}

/** The types of the account's log lines. */
export async function loggedTypes(
  { log }: PasswordChangeStoreHarness,
  userId: string
): Promise<readonly string[]> {
  const lines = (await log.latest(userId, OPENED, 10)) ?? [];
  return lines.map(({ type }) => type).toSorted();
}

/** A change from "old" to "new" that ends the other sessions. */
export function aChange(userId: string, sid: string): PasswordChange {
  return {
    userId,
    sid,
    currentHash: "old",
    newHash: "new",
    endOtherSessions: true,
    place: PLACE,
    at: CHANGED,
  };
}

/** The cases every adapter runs. */
export const PASSWORD_CHANGE_STORE_CONTRACT_CASES: readonly PasswordChangeStoreCase[] =
  [
    {
      name: "stores the hash, ends the account's other sessions and logs it all",
      run: async (harness) => {
        const { userId, here, phone } = await seedTwoSessions(harness);
        const stranger = await seedTwoSessions(harness);

        const stored = await harness.changes.store(aChange(userId, here));

        expect(stored).toEqual({ ended: 1 });
        expect(await harness.hashOf(userId)).toBe("new");
        expect(await isEnded(harness, userId, here)).toBe(false);
        expect(await isEnded(harness, userId, phone)).toBe(true);
        expect(await loggedTypes(harness, userId)).toEqual([
          "password-changed",
          "session-ended",
        ]);
        expect(await harness.hashOf(stranger.userId)).toBe("old");
        expect(await isEnded(harness, stranger.userId, stranger.here)).toBe(
          false
        );
        expect(await loggedTypes(harness, stranger.userId)).toEqual([]);
      },
    },
    {
      name: "keeps the other sessions when they are to stay, and logs where the player was",
      run: async (harness) => {
        const { userId, here, phone } = await seedTwoSessions(harness);

        const stored = await harness.changes.store({
          ...aChange(userId, here),
          endOtherSessions: false,
        });

        expect(stored).toEqual({ ended: 0 });
        expect(await isEnded(harness, userId, phone)).toBe(false);
        expect(await harness.log.latest(userId, OPENED, 10)).toEqual([
          { type: "password-changed", method: null, ...PLACE, at: CHANGED },
        ]);
      },
    },
    {
      name: "writes nothing when the password changed in the meantime",
      run: async (harness) => {
        const { userId, here, phone } = await seedTwoSessions(harness);

        const stored = await harness.changes.store({
          ...aChange(userId, here),
          currentHash: "older",
        });

        expect(stored).toBeNull();
        expect(await harness.hashOf(userId)).toBe("old");
        expect(await isEnded(harness, userId, phone)).toBe(false);
        expect(await loggedTypes(harness, userId)).toEqual([]);
      },
    },
    {
      name: "stores one of two changes sent at once",
      run: async (harness) => {
        const { userId, here, phone } = await seedTwoSessions(harness);

        const stored = await Promise.all([
          harness.changes.store({ ...aChange(userId, here), newHash: "one" }),
          harness.changes.store({ ...aChange(userId, phone), newHash: "two" }),
        ]);

        const wins = stored.map((change) => change !== null);
        expect(wins.toSorted()).toEqual([false, true]);
        expect(await harness.hashOf(userId)).toBe(wins[0] ? "one" : "two");
        // The winner's own session stands.
        expect(await isEnded(harness, userId, wins[0] ? here : phone)).toBe(
          false
        );
        expect(await loggedTypes(harness, userId)).toEqual([
          "password-changed",
          "session-ended",
        ]);
      },
    },
    {
      name: "answers null for an account that is gone",
      run: async ({ changes }) => {
        expect(await changes.store(aChange("gone", "any"))).toBeNull();
      },
    },
  ];
