/**
 * What every `PasswordHashStore` must do, as cases any adapter's test file
 * runs.
 *
 * @module auth/testing/password-hash-store-contract
 */
import { expect } from "vitest";
import type { PasswordHashStore } from "@/lib/auth/password-hash-store";

/** A store under test, with a way to fill it and to look inside. */
export interface PasswordHashStoreHarness {
  readonly store: PasswordHashStore;
  /** @returns the id of a new account with this hash */
  readonly seedAccount: (hash: string) => Promise<string>;
  readonly hashOf: (userId: string) => Promise<string | null>;
}

/** One promise of the port. */
export interface PasswordHashStoreCase {
  readonly name: string;
  readonly run: (harness: PasswordHashStoreHarness) => Promise<void>;
}

/** The cases every adapter runs. */
export const PASSWORD_HASH_STORE_CONTRACT_CASES: readonly PasswordHashStoreCase[] =
  [
    {
      name: "replaces the hash the caller read, for that account only",
      run: async ({ store, seedAccount, hashOf }) => {
        const userId = await seedAccount("old");
        const other = await seedAccount("old");

        expect(
          await store.replaceHash({
            userId,
            currentHash: "old",
            newHash: "new",
          })
        ).toBe(true);

        expect(await hashOf(userId)).toBe("new");
        expect(await hashOf(other)).toBe("old");
      },
    },
    {
      name: "leaves a password that changed in the meantime",
      run: async ({ store, seedAccount, hashOf }) => {
        const userId = await seedAccount("changed");

        expect(
          await store.replaceHash({
            userId,
            currentHash: "old",
            newHash: "new",
          })
        ).toBe(false);

        expect(await hashOf(userId)).toBe("changed");
      },
    },
    {
      name: "answers false for an account that is gone",
      run: async ({ store }) => {
        const gone = { userId: "gone", currentHash: "old", newHash: "new" };
        expect(await store.replaceHash(gone)).toBe(false);
      },
    },
  ];
