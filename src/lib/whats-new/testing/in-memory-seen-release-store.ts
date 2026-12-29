/**
 * What each account has seen of the release notes, in memory: the fake of
 * `SeenReleaseStore`.
 *
 * @module whats-new/testing/in-memory-seen-release-store
 */
import type { SeenReleaseStore } from "@/lib/whats-new/seen-release-store";

/** The fake, and what the database does to its rows. */
export interface InMemorySeenReleaseStore {
  readonly store: SeenReleaseStore;
  readonly deleteAccount: (userId: string) => void;
}

/** @returns a store in which nobody has seen anything */
export function inMemorySeenReleaseStore(): InMemorySeenReleaseStore {
  const seen = new Map<string, string>();
  return {
    store: {
      read: async (userId) => ({ seenVersion: seen.get(userId) ?? null }),
      async markSeen(userId, { version, olderVersions }) {
        const before = seen.get(userId);
        if (before === undefined || olderVersions.includes(before)) {
          seen.set(userId, version);
        }
      },
    },
    deleteAccount: (userId) => void seen.delete(userId),
  };
}
