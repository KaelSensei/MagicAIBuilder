/**
 * The in-memory fake of the `PasswordHashStore` port. Tests only.
 *
 * @module auth/testing/in-memory-password-hash-store
 */
import type { PasswordHashStoreHarness } from "./password-hash-store-contract";

/** Builds an empty store, with the calls a test sets it up and reads it with. */
export function inMemoryPasswordHashStore(): PasswordHashStoreHarness {
  const hashes = new Map<string, string>();
  return {
    store: {
      replaceHash: async ({ userId, currentHash, newHash }) => {
        if (hashes.get(userId) !== currentHash) return false;
        hashes.set(userId, newHash);
        return true;
      },
    },
    seedAccount: async (hash) => {
      const userId = `user-${hashes.size + 1}`;
      hashes.set(userId, hash);
      return userId;
    },
    hashOf: async (userId) => hashes.get(userId) ?? null,
  };
}
