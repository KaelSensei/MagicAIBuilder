/**
 * What every `TwoStepStore` must do, as cases any adapter's test file runs.
 *
 * @module auth/two-step/testing/two-step-store-contract
 */
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import type { SecurityLog } from "@/lib/auth/security-log/security-log";
import type { SessionStore } from "@/lib/auth/session-registry/session-store";
import type { PendingStore } from "@/lib/auth/two-step/pending-sign-in";
import type {
  Confirmation,
  TwoStepStore,
} from "@/lib/auth/two-step/two-step-store";

/** A store under test, with a way to fill it and to look inside. */
export interface TwoStepStoreHarness {
  readonly store: TwoStepStore;
  readonly pending: PendingStore;
  readonly sessions: SessionStore;
  readonly log: SecurityLog;
  /** @returns the id of a new account */
  readonly seedAccount: () => Promise<string>;
}

/** One promise of the port. */
export interface TwoStepStoreCase {
  readonly name: string;
  readonly run: (harness: TwoStepStoreHarness) => Promise<void>;
}

const BEGUN = new Date("2026-12-28T10:00:00.000Z");
const LATER = new Date("2026-12-28T12:00:00.123Z");
const PLACE = { browser: "firefox", os: "linux", country: "FR" } as const;
const CHANGE = { place: PLACE, at: LATER };
const SEALED = { secretCiphertext: "a closed secret", keyId: "key-1" };
const OLD_CODES = ["hash-1", "hash-2", "hash-3"];

const aConfirmation = (
  userId: string,
  over: Partial<Confirmation> = {}
): Confirmation => ({
  userId,
  sid: "here",
  secretCiphertext: SEALED.secretCiphertext,
  step: 100,
  codeHashes: OLD_CODES,
  endOtherSessions: false,
  ...CHANGE,
  ...over,
});

/** @returns the id of an account whose two-step is on, last at step 100 */
export async function turnedOn(harness: TwoStepStoreHarness): Promise<string> {
  const userId = await harness.seedAccount();
  await harness.store.begin(userId, SEALED, BEGUN);
  const confirmed = await harness.store.confirm(aConfirmation(userId));
  if (confirmed === null) throw new Error("Two-step was not turned on");
  return userId;
}

async function openSession(
  { sessions }: TwoStepStoreHarness,
  userId: string
): Promise<string> {
  const sid = randomUUID();
  await sessions.open({
    userId,
    sid,
    method: "password",
    browser: null,
    os: null,
    country: null,
    deviceId: null,
    createdAt: BEGUN,
    absoluteExpiresAt: new Date("2027-01-26T10:00:00.000Z"),
    reauthenticatedAt: BEGUN,
  });
  return sid;
}

async function loggedTypes(
  { log }: TwoStepStoreHarness,
  userId: string
): Promise<readonly string[]> {
  const lines = (await log.latest(userId, new Date(0), 50)) ?? [];
  return lines.map(({ type }) => type).toSorted();
}

const spend = (
  { store }: TwoStepStoreHarness,
  userId: string,
  step: number,
  secretCiphertext = SEALED.secretCiphertext
) => store.spendStep({ userId, secretCiphertext, step, resealed: null });

/** The cases every adapter runs. */
export const TWO_STEP_STORE_CONTRACT_CASES: readonly TwoStepStoreCase[] = [
  {
    name: "says that an account without an app has two-step off",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();
      expect(await store.factorOf(userId)).toBeNull();
      expect(await store.statusOf(userId)).toEqual({
        isOn: false,
        recoveryCodesLeft: 0,
      });
    },
  },
  {
    name: "keeps an app being added without turning anything on",
    run: async (harness) => {
      const { store } = harness;
      const userId = await harness.seedAccount();
      expect(await store.begin(userId, SEALED, BEGUN)).toBe("begun");
      expect(await store.factorOf(userId)).toEqual({
        ...SEALED,
        confirmedAt: null,
      });
      expect((await store.statusOf(userId))?.isOn).toBe(false);
      expect(await spend(harness, userId, 100)).toBe(false);
      expect(await store.renewRecoveryCodes(userId, ["x"], CHANGE)).toBe(false);
      const off = { userId, sid: "here", endOtherSessions: true, ...CHANGE };
      expect(await store.turnOff(off)).toBeNull();
      expect(await loggedTypes(harness, userId)).toEqual([]);
    },
  },
  {
    name: "starts again over an app that was never confirmed",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();
      const again = { secretCiphertext: "another secret", keyId: "key-2" };
      await store.begin(userId, SEALED, BEGUN);
      expect(await store.begin(userId, again, LATER)).toBe("begun");
      expect(await store.confirm(aConfirmation(userId))).toBeNull();
      expect(await store.factorOf(userId)).toEqual({
        ...again,
        confirmedAt: null,
      });
    },
  },
  {
    name: "turns two-step on once, with its codes and its line in the log",
    run: async (harness) => {
      const { store } = harness;
      const userId = await turnedOn(harness);
      expect(await store.statusOf(userId)).toEqual({
        isOn: true,
        recoveryCodesLeft: 3,
      });
      expect(await store.factorOf(userId)).toEqual({
        ...SEALED,
        confirmedAt: LATER,
      });
      expect(await store.confirm(aConfirmation(userId))).toBeNull();
      expect(await store.begin(userId, SEALED, LATER)).toBe("already-on");
      expect(await loggedTypes(harness, userId)).toEqual(["two-step-on"]);
    },
  },
  {
    name: "ends the account's other sessions when asked, on and off",
    run: async (harness) => {
      const { store } = harness;
      const userId = await harness.seedAccount();
      const sid = await openSession(harness, userId);
      await openSession(harness, userId);
      await store.begin(userId, SEALED, BEGUN);
      const on = aConfirmation(userId, { sid, endOtherSessions: true });
      expect(await store.confirm(on)).toEqual({ ended: 1 });

      await openSession(harness, userId);
      const off = { userId, sid, ...CHANGE };
      expect(await store.turnOff({ ...off, endOtherSessions: true })).toEqual({
        ended: 1,
      });
      const left = await harness.sessions.listLive({ userId, sid }, LATER);
      expect(left?.map(({ isCurrent }) => isCurrent)).toEqual([true]);
    },
  },
  {
    name: "spends a step once, and never an earlier one",
    run: async (harness) => {
      const userId = await turnedOn(harness);
      expect(await spend(harness, userId, 100)).toBe(false);
      expect(await spend(harness, userId, 102)).toBe(true);
      expect(await spend(harness, userId, 102)).toBe(false);
      expect(await spend(harness, userId, 101)).toBe(false);
      expect(await spend(harness, userId, 103, "another secret")).toBe(false);
      expect(await spend(harness, userId, 103)).toBe(true);
    },
  },
  {
    name: "gives a step to one of several requests at once",
    run: async (harness) => {
      const userId = await turnedOn(harness);
      const spent = await Promise.all(
        Array.from({ length: 5 }, () => spend(harness, userId, 200))
      );
      expect(spent.filter(Boolean)).toHaveLength(1);
    },
  },
  {
    name: "keeps the secret closed with a newer key when a step is spent",
    run: async (harness) => {
      const { store } = harness;
      const userId = await turnedOn(harness);
      const resealed = { secretCiphertext: "closed again", keyId: "key-2" };
      const { secretCiphertext } = SEALED;
      await store.spendStep({ userId, secretCiphertext, step: 101, resealed });
      expect(await store.factorOf(userId)).toEqual({
        ...resealed,
        confirmedAt: LATER,
      });
      expect(await spend(harness, userId, 101, "closed again")).toBe(false);
    },
  },
  {
    name: "takes a recovery code once, from its own account, and logs it",
    run: async (harness) => {
      const { store } = harness;
      const userId = await turnedOn(harness);
      const other = await harness.seedAccount();
      expect(await store.spendRecoveryCode(other, "hash-1", CHANGE)).toBe(
        false
      );
      expect(await store.spendRecoveryCode(userId, "hash-9", CHANGE)).toBe(
        false
      );
      const spent = await Promise.all(
        Array.from({ length: 5 }, () =>
          store.spendRecoveryCode(userId, "hash-1", CHANGE)
        )
      );
      expect(spent.filter(Boolean)).toHaveLength(1);
      expect((await store.statusOf(userId))?.recoveryCodesLeft).toBe(2);
      expect(await loggedTypes(harness, userId)).toEqual([
        "recovery-code-used",
        "two-step-on",
      ]);
    },
  },
  {
    name: "voids the old codes when it keeps new ones",
    run: async (harness) => {
      const { store } = harness;
      const userId = await turnedOn(harness);
      await store.spendRecoveryCode(userId, "hash-1", CHANGE);
      expect(await store.renewRecoveryCodes(userId, ["new"], CHANGE)).toBe(
        true
      );
      expect((await store.statusOf(userId))?.recoveryCodesLeft).toBe(1);
      expect(await store.spendRecoveryCode(userId, "hash-2", CHANGE)).toBe(
        false
      );
      expect(await store.spendRecoveryCode(userId, "new", CHANGE)).toBe(true);
    },
  },
  {
    name: "leaves nothing behind when two-step is turned off",
    run: async (harness) => {
      const { store, pending } = harness;
      const userId = await turnedOn(harness);
      const tokenHash = `token-${randomUUID()}`;
      await pending.open(
        {
          tokenHash,
          userId,
          method: "password",
          leakedHashMark: null,
          expiresAt: new Date(LATER.getTime() + 1000),
        },
        LATER
      );
      const off = { userId, sid: "here", endOtherSessions: false, ...CHANGE };
      expect(await store.turnOff(off)).toEqual({ ended: 0 });
      expect(await store.turnOff(off)).toBeNull();
      expect(await store.factorOf(userId)).toBeNull();
      expect(await store.spendRecoveryCode(userId, "hash-1", CHANGE)).toBe(
        false
      );
      expect(await pending.close(tokenHash, LATER)).toBeNull();
      expect(await loggedTypes(harness, userId)).toEqual([
        "two-step-off",
        "two-step-on",
      ]);
    },
  },
];
