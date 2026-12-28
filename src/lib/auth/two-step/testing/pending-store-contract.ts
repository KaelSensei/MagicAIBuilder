/**
 * What every `PendingStore` must do, as cases any adapter's test file runs.
 *
 * @module auth/two-step/testing/pending-store-contract
 */
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import {
  PENDING_ATTEMPTS,
  PENDING_LASTS_MS,
  type PendingHolder,
  type PendingSignIn,
  type PendingStore,
} from "@/lib/auth/two-step/pending-sign-in";

/** A store under test, with a way to fill it. */
export interface PendingStoreHarness {
  readonly pending: PendingStore;
  readonly seedHolder: () => Promise<PendingHolder>;
}

/** One promise of the port. */
export interface PendingStoreCase {
  readonly name: string;
  readonly run: (harness: PendingStoreHarness) => Promise<void>;
}

const NOW = new Date("2026-12-28T12:00:00.123Z");
const later = (ms: number) => new Date(NOW.getTime() + ms);

async function opened(
  { pending, seedHolder }: PendingStoreHarness,
  over: Partial<PendingSignIn> = {}
) {
  const holder = await seedHolder();
  const row: PendingSignIn = {
    tokenHash: `token-${randomUUID()}`,
    userId: holder.id,
    method: "password",
    leakedHashMark: null,
    expiresAt: later(PENDING_LASTS_MS),
    ...over,
  };
  await pending.open(row, NOW);
  return { holder, ...row };
}

/** The cases every adapter runs. */
export const PENDING_STORE_CONTRACT_CASES: readonly PendingStoreCase[] = [
  {
    name: "says whose sign-in waits, then gives it back once",
    run: async (harness) => {
      const { pending } = harness;
      const { holder, tokenHash, userId } = await opened(harness, {
        method: "google",
        leakedHashMark: "a mark",
      });
      expect(await pending.holderOf(tokenHash, NOW)).toEqual(holder);
      const closed = await Promise.all(
        Array.from({ length: 5 }, () => pending.close(tokenHash, NOW))
      );
      expect(closed.filter((first) => first !== null)).toEqual([
        { userId, method: "google", leakedHashMark: "a mark" },
      ]);
      expect(await pending.holderOf(tokenHash, NOW)).toBeNull();
    },
  },
  {
    name: "allows five attempts, however many come at once",
    run: async (harness) => {
      const { pending } = harness;
      const { tokenHash } = await opened(harness);
      const taken = await Promise.all(
        Array.from({ length: 9 }, () => pending.takeAttempt(tokenHash, NOW))
      );
      expect(taken.filter(Boolean)).toHaveLength(PENDING_ATTEMPTS);
      expect(await pending.holderOf(tokenHash, NOW)).toBeNull();
    },
  },
  {
    name: "still closes on the last attempt",
    run: async (harness) => {
      const { pending } = harness;
      const { tokenHash } = await opened(harness);
      for (let taken = 0; taken < PENDING_ATTEMPTS; taken += 1) {
        await pending.takeAttempt(tokenHash, NOW);
      }
      expect(await pending.close(tokenHash, NOW)).not.toBeNull();
    },
  },
  {
    name: "ends after five minutes",
    run: async (harness) => {
      const { pending } = harness;
      const { tokenHash } = await opened(harness);
      const justBefore = later(PENDING_LASTS_MS - 1);
      expect(await pending.holderOf(tokenHash, justBefore)).not.toBeNull();
      const end = later(PENDING_LASTS_MS);
      expect(await pending.holderOf(tokenHash, end)).toBeNull();
      expect(await pending.takeAttempt(tokenHash, end)).toBe(false);
      expect(await pending.close(tokenHash, end)).toBeNull();
    },
  },
  {
    name: "knows nothing of a token it never gave",
    run: async ({ pending }) => {
      expect(await pending.holderOf("never", NOW)).toBeNull();
      expect(await pending.takeAttempt("never", NOW)).toBe(false);
      expect(await pending.close("never", NOW)).toBeNull();
    },
  },
];
