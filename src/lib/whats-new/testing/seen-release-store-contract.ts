/**
 * What every `SeenReleaseStore` must do, as cases any adapter's test file runs.
 *
 * @module whats-new/testing/seen-release-store-contract
 */
import { expect } from "vitest";
import type { SeenReleaseStore } from "@/lib/whats-new/seen-release-store";

/** A store under test, with a way to fill it. */
export interface SeenReleaseStoreHarness {
  readonly store: SeenReleaseStore;
  /** @returns the id of a new account */
  readonly seedAccount: () => Promise<string>;
  readonly deleteAccount: (userId: string) => Promise<void>;
}

/** One promise of the port. */
export interface SeenReleaseStoreCase {
  readonly name: string;
  readonly run: (harness: SeenReleaseStoreHarness) => Promise<void>;
}

const FIRST = { version: "0.1.0", olderVersions: [] };
const SECOND = { version: "0.2.0", olderVersions: ["0.1.0"] };
const THIRD = { version: "0.3.0", olderVersions: ["0.2.0", "0.1.0"] };

/** The cases every adapter runs. */
export const SEEN_RELEASE_STORE_CASES: readonly SeenReleaseStoreCase[] = [
  {
    name: "says that a new account has seen nothing yet",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();

      expect(await store.read(userId)).toEqual({ seenVersion: null });
    },
  },
  {
    name: "keeps the newest version shown, for that account alone",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();
      const other = await seedAccount();

      await store.markSeen(userId, FIRST);
      await store.markSeen(userId, THIRD);

      expect(await store.read(userId)).toEqual({ seenVersion: "0.3.0" });
      expect(await store.read(other)).toEqual({ seenVersion: null });
    },
  },
  {
    name: "never goes back, whichever of two tabs comes last",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();

      await store.markSeen(userId, THIRD);
      await store.markSeen(userId, SECOND);
      expect(await store.read(userId)).toEqual({ seenVersion: "0.3.0" });

      const together = await seedAccount();
      await Promise.all(
        [SECOND, THIRD, FIRST, THIRD, SECOND].map((shown) =>
          store.markSeen(together, shown)
        )
      );
      expect(await store.read(together)).toEqual({
        seenVersion: "0.3.0",
      });
    },
  },
  {
    name: "forgets a deleted account",
    run: async ({ store, seedAccount, deleteAccount }) => {
      const userId = await seedAccount();
      await store.markSeen(userId, FIRST);

      await deleteAccount(userId);

      expect(await store.read(userId)).toEqual({ seenVersion: null });
    },
  },
];
