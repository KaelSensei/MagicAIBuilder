/**
 * The PostgreSQL adapter of the pending sign-ins.
 *
 * Identity context, infrastructure. Unlike the rest of the feature, nothing here
 * answers for a missing table: a pending sign-in exists only for an account
 * whose app was read from a table of the same migration.
 *
 * @module auth/two-step/prisma-pending-store
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  FIRST_STEPS,
  PENDING_ATTEMPTS,
  type FirstStepPassed,
  type PendingStore,
} from "./pending-sign-in";

/** Rows one sweep deletes at most. */
const SWEPT_AT_ONCE = 100;

/** The rows that may still be answered at `now`. */
const waitingAt = (tokenHash: string, now: Date) => ({
  tokenHash,
  expiresAt: { gt: now },
});

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to read and write through: the app's, or a test's
 */
export function prismaPendingStore(
  client: Pick<PrismaClient, "pendingSignIn" | "$queryRaw">
): PendingStore {
  return {
    async open(pending, now) {
      await client.pendingSignIn.create({ data: pending });
      await client.pendingSignIn.deleteMany({
        where: { expiresAt: { lte: now } },
        limit: SWEPT_AT_ONCE,
      });
    },
    async holderOf(tokenHash, now) {
      const pending = await client.pendingSignIn.findFirst({
        where: {
          ...waitingAt(tokenHash, now),
          attempts: { lt: PENDING_ATTEMPTS },
        },
        select: {
          user: { select: { id: true, email: true, name: true, image: true } },
        },
      });
      return pending?.user ?? null;
    },
    async takeAttempt(tokenHash, now) {
      // One statement: PostgreSQL reads the count again after another update.
      const { count } = await client.pendingSignIn.updateMany({
        where: {
          ...waitingAt(tokenHash, now),
          attempts: { lt: PENDING_ATTEMPTS },
        },
        data: { attempts: { increment: 1 } },
      });
      return count > 0;
    },
    async close(tokenHash, now) {
      // One statement: PostgreSQL gives the row to one of two at once.
      const [row] = await client.$queryRaw<
        (Omit<FirstStepPassed, "method"> & {
          readonly method: string;
          readonly expiresAt: Date;
        })[]
      >`
        DELETE FROM "PendingSignIn" WHERE "tokenHash" = ${tokenHash}
        RETURNING "userId", "method", "leakedHashMark", "expiresAt"`;
      if (!row || row.expiresAt <= now) return null;
      const method = FIRST_STEPS.find((step) => step === row.method);
      const { userId, leakedHashMark } = row;
      return method ? { userId, method, leakedHashMark } : null;
    },
  };
}

/** The store the app keeps pending sign-ins in. */
export const pendingStore = prismaPendingStore(prisma);
