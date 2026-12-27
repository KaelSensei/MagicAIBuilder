/**
 * What every `SessionStore` must do, as cases any adapter's test file runs.
 *
 * @module auth/session-registry/testing/session-store-contract
 */
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import type { SecurityLog } from "@/lib/auth/security-log/security-log";
import type {
  NewSession,
  SessionStore,
} from "@/lib/auth/session-registry/session-store";

/** A store under test, with a way to fill it. */
export interface SessionStoreHarness {
  readonly store: SessionStore;
  /** The security log the store writes the ends of sessions to. */
  readonly log: SecurityLog;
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
    name: "ends the other sessions of a browser that signed in again",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();
      const before = aSession(userId, { deviceId: "this browser" });
      const again = aSession(userId, { deviceId: "this browser" });
      const elsewhere = aSession(userId, { deviceId: "another" });
      const unknown = aSession(userId);
      const stranger = aSession(await seedAccount(), {
        deviceId: "this browser",
      });
      const all = [before, again, elsewhere, unknown, stranger];
      for (const session of all) await store.open(session);

      await store.replace(again, "this browser", LATER);

      const endedAt = await Promise.all(
        all.map(async (session) => {
          const record = (await store.find(session))?.record;
          return record && record !== "no-registry" ? record.revokedAt : record;
        })
      );
      expect(endedAt).toEqual([LATER, null, null, null, null]);
    },
  },
  {
    name: "lists the account's live sessions, the one that asks first, without their names",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();
      const asking = aSession(userId);
      const older = aSession(userId, { method: null, country: null });
      const newer = aSession(userId, { method: "google", browser: null });
      const ended = aSession(userId);
      const expired = aSession(userId, { absoluteExpiresAt: LATER });
      const idle = aSession(userId, {
        createdAt: new Date(LATER.getTime() - 7 * 24 * 3_600_000 - 3_600_000),
      });
      const others = [older, newer, ended, expired, idle];
      for (const session of [...others, asking]) await store.open(session);
      await store.open(aSession(await seedAccount()));
      await store.touch(newer, LATER);
      await store.revoke(ended, "signed-out", LATER);

      const listed = await store.listLive(asking, LATER);

      const common = { id: expect.any(String), os: "linux", createdAt: OPENED };
      expect(listed).toEqual([
        {
          ...common,
          isCurrent: true,
          method: "password",
          browser: "firefox",
          country: "FR",
          lastSeenAt: OPENED,
        },
        {
          ...common,
          isCurrent: false,
          method: "google",
          browser: null,
          country: "FR",
          lastSeenAt: LATER,
        },
        {
          ...common,
          isCurrent: false,
          method: null,
          browser: "firefox",
          country: null,
          lastSeenAt: OPENED,
        },
      ]);
    },
  },
  {
    name: "ends all of the account's sessions but the one that asks, and logs each",
    run: async ({ store, log, seedAccount }) => {
      const userId = await seedAccount();
      const asking = aSession(userId);
      const others = [aSession(userId), aSession(userId, { country: null })];
      const over = aSession(userId, { absoluteExpiresAt: LATER });
      const stranger = aSession(await seedAccount());
      for (const session of [asking, ...others, over, stranger]) {
        await store.open(session);
      }

      expect(await store.endOthers(asking, LATER)).toBe(2);
      expect(await store.endOthers(asking, LATEST)).toBe(0);

      expect(await store.listLive(asking, LATER)).toHaveLength(1);
      expect(await store.listLive(stranger, LATER)).toHaveLength(1);
      for (const session of others) {
        expect((await store.find(session))?.record).toMatchObject({
          revokedAt: LATER,
        });
      }
      expect((await store.find(over))?.record).toMatchObject({
        revokedAt: null,
      });
      const lines = await log.latest(userId, OPENED, 10);
      const line = {
        type: "session-ended",
        method: null,
        browser: "firefox",
        os: "linux",
        at: LATER,
      };
      expect(lines).toHaveLength(2);
      expect(lines).toEqual(
        expect.arrayContaining([
          { ...line, country: "FR" },
          { ...line, country: null },
        ])
      );
      expect(await log.latest(stranger.userId, OPENED, 10)).toEqual([]);
    },
  },
  {
    name: "ends one session by its row, and never another account's or the one that asks",
    run: async ({ store, log, seedAccount }) => {
      const userId = await seedAccount();
      const asking = aSession(userId);
      const stranger = aSession(await seedAccount());
      const [wanted, kept] = [aSession(userId), aSession(userId)];
      for (const session of [asking, wanted, kept, stranger]) {
        await store.open(session);
      }
      const rowOf = async (session: NewSession) => {
        const listed = await store.listLive(session, LATER);
        return listed?.find(({ isCurrent }) => isCurrent)?.id ?? "no row";
      };
      const wantedRow = await rowOf(wanted);

      for (const refused of [
        await rowOf(stranger),
        await rowOf(asking),
        "unknown",
        wanted.sid,
      ]) {
        expect(await store.endOthers(asking, LATER, refused)).toBe(0);
      }
      expect(await log.latest(userId, OPENED, 10)).toEqual([]);

      expect(await store.endOthers(asking, LATER, wantedRow)).toBe(1);
      expect(await store.endOthers(asking, LATER, wantedRow)).toBe(0);

      expect((await store.find(kept))?.record).toMatchObject({
        revokedAt: null,
      });
      expect(await log.latest(userId, OPENED, 10)).toHaveLength(1);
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
