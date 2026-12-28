/**
 * The PostgreSQL adapter of the challenge store.
 *
 * Identity context, infrastructure.
 *
 * @module auth/passkeys/prisma-challenge-store
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isMissingTable } from "@/lib/db/prisma-errors";
import type { StoredChallenge } from "./challenge";
import type { ChallengeStore } from "./challenge-store";

/** Rows one sweep deletes at most. */
const SWEPT_AT_ONCE = 100;

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to read and write through: the app's, or a test's
 */
export function prismaChallengeStore(
  client: Pick<PrismaClient, "authChallenge" | "$queryRaw">
): ChallengeStore {
  return {
    async issue(challenge, now) {
      try {
        await client.authChallenge.create({ data: challenge });
        await client.authChallenge.deleteMany({
          where: { expiresAt: { lt: now } },
          limit: SWEPT_AT_ONCE,
        });
        return true;
      } catch (error) {
        if (!isMissingTable(error)) throw error;
        return false;
      }
    },
    async consume(challenge) {
      try {
        // One statement: PostgreSQL gives the row to one of two at once.
        const [taken] = await client.$queryRaw<StoredChallenge[]>`
          DELETE FROM "AuthChallenge" WHERE "challenge" = ${challenge}
          RETURNING "challenge", "kind", "userId", "sid", "expiresAt"`;
        return taken ?? null;
      } catch (error) {
        // Every sign-in with Google asks: none may wait for the migration.
        if (!isMissingTable(error)) throw error;
        return null;
      }
    },
  };
}

/** The store the app keeps challenges in. */
export const challengeStore = prismaChallengeStore(prisma);
