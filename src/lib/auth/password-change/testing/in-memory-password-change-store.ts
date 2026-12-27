/**
 * The in-memory fake of the `PasswordChangeStore` port, on the sessions and the
 * log of an in-memory session store. Tests only.
 *
 * @module auth/password-change/testing/in-memory-password-change-store
 */
import type { PasswordChangeStore } from "@/lib/auth/password-change/password-change-store";
import type { InMemorySessionStore } from "@/lib/auth/session-registry/testing/in-memory-session-store";

/** The fake, with the calls a test sets it up and reads it with. */
export interface InMemoryPasswordChangeStore extends PasswordChangeStore {
  /** Null for an account without a password. */
  readonly setHash: (userId: string, hash: string | null) => void;
  readonly hashOf: (userId: string) => string | null;
}

/** Builds a store without any password. */
export function inMemoryPasswordChangeStore({
  store: sessions,
  eventLog,
}: Pick<
  InMemorySessionStore,
  "store" | "eventLog"
>): InMemoryPasswordChangeStore {
  const hashes = new Map<string, string | null>();
  return {
    setHash: (userId, hash) => void hashes.set(userId, hash),
    hashOf: (userId) => hashes.get(userId) ?? null,
    store: async ({
      userId,
      sid,
      currentHash,
      newHash,
      endOtherSessions,
      place,
      at,
    }) => {
      if (hashes.get(userId) !== currentHash) return null;
      hashes.set(userId, newHash);
      const ended = endOtherSessions
        ? await sessions.endOthers({ userId, sid }, at)
        : 0;
      await eventLog.record(userId, {
        type: "password-changed",
        method: null,
        ...place,
        at,
      });
      return { ended };
    },
  };
}
