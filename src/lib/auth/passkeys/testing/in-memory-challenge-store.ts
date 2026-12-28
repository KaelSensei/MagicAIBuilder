/**
 * The in-memory fake of the `ChallengeStore` port. Tests only.
 *
 * @module auth/passkeys/testing/in-memory-challenge-store
 */
import type { StoredChallenge } from "@/lib/auth/passkeys/challenge";
import type { ChallengeStore } from "@/lib/auth/passkeys/challenge-store";

/** The fake, with a look at what waits. */
export interface InMemoryChallengeStore extends ChallengeStore {
  readonly waiting: () => readonly StoredChallenge[];
}

/** Builds an empty store. */
export function inMemoryChallengeStore(): InMemoryChallengeStore {
  const rows = new Map<string, StoredChallenge>();
  return {
    waiting: () => [...rows.values()],
    issue: async (challenge, now) => {
      if (rows.has(challenge.challenge)) throw new Error("Sent already");
      rows.set(challenge.challenge, challenge);
      for (const row of rows.values()) {
        if (row.expiresAt < now) rows.delete(row.challenge);
      }
      return true;
    },
    consume: async (value) => {
      const taken = rows.get(value) ?? null;
      rows.delete(value);
      return taken;
    },
  };
}
