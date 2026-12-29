/**
 * The PostgreSQL adapter of the password change store.
 *
 * Identity context, infrastructure. One transaction around the three writes
 * other features already make. The hash comes first: its row lock makes a
 * second change wait, then find another hash and write nothing.
 *
 * A site that runs before the migrations of the sessions and of the log cannot
 * change a password: a missing table fails the transaction, and nothing stays.
 *
 * @module auth/password-change/prisma-password-change-store
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { prismaPasswordHashStore } from "@/lib/auth/prisma-password-hash-store";
import { prismaSecurityLog } from "@/lib/auth/security-log/prisma-security-log";
import { prismaOwnSessions } from "@/lib/auth/session-registry/prisma-own-sessions";
import { prisma } from "@/lib/db/prisma";
import type { PasswordChangeStore } from "./password-change-store";

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to write through: the app's, or a test's
 */
export function prismaPasswordChangeStore(
  client: Pick<PrismaClient, "$transaction">
): PasswordChangeStore {
  return {
    store: ({ endOtherSessions, place, at, ...change }) =>
      client.$transaction(async (tx) => {
        if (!(await prismaPasswordHashStore(tx).replaceHash(change))) {
          return null;
        }
        const ended = endOtherSessions
          ? await prismaOwnSessions(tx).endOthers(change, at)
          : 0;
        await prismaSecurityLog(tx).record(change.userId, {
          type: "password-changed",
          method: null,
          ...place,
          at,
        });
        return { ended };
      }),
  };
}

/** The store the app changes passwords through. */
export const passwordChangeStore = prismaPasswordChangeStore(prisma);
