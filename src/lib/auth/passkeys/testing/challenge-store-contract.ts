/**
 * What every `ChallengeStore` must do, as cases any adapter's test file runs.
 *
 * @module auth/passkeys/testing/challenge-store-contract
 */
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import {
  CHALLENGE_LASTS_MS,
  challengeFor,
} from "@/lib/auth/passkeys/challenge";
import type { ChallengeStore } from "@/lib/auth/passkeys/challenge-store";

/** A store under test, with a way to fill it. */
export interface ChallengeStoreHarness {
  readonly challenges: ChallengeStore;
  /** @returns the id of a new account */
  readonly seedAccount: () => Promise<string>;
}

/** One promise of the port. */
export interface ChallengeStoreCase {
  readonly name: string;
  readonly run: (harness: ChallengeStoreHarness) => Promise<void>;
}

const NOW = new Date("2026-12-27T12:00:00.123Z");

function aSignInChallenge(now = NOW) {
  return challengeFor(
    `challenge-${randomUUID()}`,
    { kind: "passkey-sign-in", holder: null },
    now
  );
}

/** The cases every adapter runs. */
export const CHALLENGE_STORE_CONTRACT_CASES: readonly ChallengeStoreCase[] = [
  {
    name: "gives a challenge back as it was sent, and only once",
    run: async ({ challenges, seedAccount }) => {
      const userId = await seedAccount();
      const sent = challengeFor(
        `challenge-${randomUUID()}`,
        { kind: "passkey-register", holder: { userId, sid: "this-session" } },
        NOW
      );

      expect(await challenges.issue(sent, NOW)).toBe(true);

      expect(await challenges.consume(sent.challenge)).toEqual(sent);
      expect(await challenges.consume(sent.challenge)).toBeNull();
    },
  },
  {
    name: "gives a challenge to one of several answers sent at once",
    run: async ({ challenges }) => {
      const sent = aSignInChallenge();
      await challenges.issue(sent, NOW);

      const taken = await Promise.all(
        Array.from({ length: 5 }, () => challenges.consume(sent.challenge))
      );

      expect(taken.filter((challenge) => challenge !== null)).toEqual([sent]);
    },
  },
  {
    name: "knows nothing of a challenge it never sent",
    run: async ({ challenges }) => {
      expect(await challenges.consume("never sent")).toBeNull();
    },
  },
  {
    name: "forgets a challenge past its time when it sends another",
    run: async ({ challenges }) => {
      const old = aSignInChallenge();
      const fresh = aSignInChallenge();
      await challenges.issue(old, NOW);
      await challenges.issue(fresh, NOW);
      const later = new Date(NOW.getTime() + CHALLENGE_LASTS_MS + 1);

      await challenges.issue(aSignInChallenge(later), later);

      expect(await challenges.consume(old.challenge)).toBeNull();
      expect(await challenges.consume(fresh.challenge)).toBeNull();
    },
  },
];
