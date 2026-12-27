/**
 * The PostgreSQL adapter of what each account has seen of the release notes:
 * one `ReleaseNotesSeen` row per account, none before the first visit.
 *
 * Site context, infrastructure. A table of its own rather than a column of
 * `User`: Auth.js's adapter, the sign-up and the deletion read whole `User`
 * rows, so a column missing in production would stop them all, while a missing
 * table only leaves the page without its marks.
 *
 * @module whats-new/prisma-seen-release-store
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isMissingTable } from "@/lib/db/prisma-errors";
import type { SeenReleaseStore } from "./seen-release-store";

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to read and write through: the app's, or a test's
 */
export function prismaSeenReleaseStore(
  client: Pick<PrismaClient, "releaseNotesSeen">
): SeenReleaseStore {
  return {
    async read(userId) {
      try {
        const seen = await client.releaseNotesSeen.findUnique({
          where: { userId },
          select: { version: true },
        });
        return { seenVersion: seen?.version ?? null };
      } catch (error) {
        if (!isMissingTable(error)) throw error;
        return null;
      }
    },
    async markSeen(userId, { version, olderVersions }) {
      try {
        const { count } = await client.releaseNotesSeen.createMany({
          data: [{ userId, version }],
          skipDuplicates: true,
        });
        if (count > 0) return;
        // One conditional statement: of two tabs, the older version never wins.
        await client.releaseNotesSeen.updateMany({
          where: { userId, version: { in: [...olderVersions] } },
          data: { version },
        });
      } catch (error) {
        if (!isMissingTable(error)) throw error;
      }
    },
  };
}

/** The store the app reads and writes. */
export const seenReleaseStore = prismaSeenReleaseStore(prisma);
