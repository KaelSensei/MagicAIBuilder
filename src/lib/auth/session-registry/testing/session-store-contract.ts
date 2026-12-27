/**
 * What every `SessionStore` must do, as cases any adapter's test file runs.
 *
 * @module auth/session-registry/testing/session-store-contract
 */
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import type {
  NewSession,
  SessionStore,
} from "@/lib/auth/session-registry/session-store";

/** A store under test, with a way to fill it. */
export interface SessionStoreHarness {
  readonly store: SessionStore;
  /** @returns the id of a new account */
  readonly seedAccount: () => Promise<string>;
  readonly deleteAccount: (userId: string) => Promise<void>;
}

/** One promise of the port. */
export interface SessionStoreCase {
  readonly name: string;
  readonly run: (harness: SessionStoreHarness) => Promise<void>;
}

const OPENED = new Date("2026-12-27T10:00:00.000Z");
const LATER = new Date("2026-12-27T12:00:00.000Z");
const LATEST = new Date("2026-12-27T14:00:00.000Z");
const ENDS = new Date("2027-01-26T10:00:00.000Z");

function aSession(
  userId: string,
  overrides: Partial<NewSession> = {}
): NewSession {
  return {
    userId,
    sid: randomUUID(),
    method: "password",
    browser: "firefox",
    os: "linux",
    country: "FR",
    deviceId: null,
    createdAt: OPENED,
    absoluteExpiresAt: ENDS,
    reauthenticatedAt: OPENED,
    ...overrides,
  };
}

/** The cases every adapter runs. */
export const SESSION_STORE_CONTRACT_CASES: readonly SessionStoreCase[] = [
  {
    name: "finds the account and the session it opened, last seen at its start",
    run: async ({ store, seedAccount }) => {
      const session = aSession(await seedAccount());
      await store.open(session);

      expect(await store.find(session)).toEqual({
        account: expect.objectContaining({
          id: session.userId,
          onboardingDone: expect.any(Boolean),
          createdAt: expect.any(Date),
        }),
        record: {
          lastSeenAt: OPENED,
          absoluteExpiresAt: ENDS,
          revokedAt: null,
          reauthenticatedAt: OPENED,
        },
      });
    },
  },
  {
    name: "tells an account without that session from an account that is gone",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();

      expect(await store.find({ userId, sid: "unknown" })).toMatchObject({
        account: { id: userId },
        record: null,
      });
      expect(await store.find({ userId: "gone", sid: "unknown" })).toBeNull();
    },
  },
  {
    name: "never finds or changes a session under another account",
    run: async ({ store, seedAccount }) => {
      const session = aSession(await seedAccount());
      const stranger = { userId: await seedAccount(), sid: session.sid };
      await store.open(session);

      await store.revoke(stranger, "signed-out", LATER);
      await store.touch(stranger, LATER);
      expect(await store.prove(stranger, LATER)).toBe(false);

      expect((await store.find(stranger))?.record).toBeNull();
      expect((await store.find(session))?.record).toMatchObject({
        revokedAt: null,
        lastSeenAt: OPENED,
        reauthenticatedAt: OPENED,
      });
    },
  },
  {
    name: "notes that the owner proved to be there, on a session that stands",
    run: async ({ store, seedAccount }) => {
      const session = aSession(await seedAccount());
      await store.open(session);

      expect(await store.prove(session, LATER)).toBe(true);
      expect((await store.find(session))?.record).toMatchObject({
        reauthenticatedAt: LATER,
      });

      await store.revoke(session, "signed-out", LATER);
      expect(await store.prove(session, LATEST)).toBe(false);
      expect(await store.prove({ ...session, sid: "unknown" }, LATEST)).toBe(
        false
      );
    },
  },
  {
    name: "leaves a session opened twice as it was, ended or not",
    run: async ({ store, seedAccount }) => {
      const session = aSession(await seedAccount());
      await store.open(session);
      await store.revoke(session, "signed-out", LATER);

      await store.open({ ...session, createdAt: LATEST });

      expect((await store.find(session))?.record).toEqual({
        lastSeenAt: OPENED,
        absoluteExpiresAt: ENDS,
        revokedAt: LATER,
        reauthenticatedAt: OPENED,
      });
    },
  },
  {
    name: "notes the last use, and never moves it back",
    run: async ({ store, seedAccount }) => {
      const session = aSession(await seedAccount());
      await store.open(session);

      await store.touch(session, LATEST);
      await store.touch(session, LATER);

      expect((await store.find(session))?.record).toMatchObject({
        lastSeenAt: LATEST,
      });
    },
  },
  {
    name: "ends one session, once, and leaves the account's others",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();
      const ended = aSession(userId);
      const other = aSession(userId);
      await store.open(ended);
      await store.open(other);

      await store.revoke(ended, "signed-out", LATER);
      await store.revoke(ended, "signed-out", LATEST);
      await store.touch(ended, LATEST);

      expect((await store.find(ended))?.record).toMatchObject({
        revokedAt: LATER,
        lastSeenAt: OPENED,
      });
      expect((await store.find(other))?.record).toMatchObject({
        revokedAt: null,
      });
    },
  },
  {
    name: "forgets the sessions that expired before a date, and no other",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();
      const old = aSession(userId, { absoluteExpiresAt: LATER });
      const kept = aSession(userId, { absoluteExpiresAt: LATEST });
      await store.open(old);
      await store.open(kept);

      await store.forgetExpired(LATEST);

      expect((await store.find(old))?.record).toBeNull();
      expect((await store.find(kept))?.record).not.toBeNull();
    },
  },
  {
    name: "forgets every session of a deleted account",
    run: async ({ store, seedAccount, deleteAccount }) => {
      const session = aSession(await seedAccount());
      await store.open(session);

      await deleteAccount(session.userId);

      expect(await store.find(session)).toBeNull();
      await expect(store.open(session)).rejects.toThrow();
    },
  },
];
