/**
 * The PostgreSQL adapter of the security log.
 *
 * Identity context, infrastructure. The lines of sessions ended from the
 * security page are not written here but with the end itself, in one statement
 * (`prisma-session-store.ts`).
 *
 * @module auth/security-log/prisma-security-log
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isMissingTable } from "@/lib/db/prisma-errors";
import { signInMethodIn } from "@/lib/auth/session-registry/sign-in-method";
import {
  SECURITY_EVENT_TYPES,
  type SecurityEventType,
  type SecurityLog,
} from "./security-log";

/** Rows one sweep deletes at most. */
const SWEPT_AT_ONCE = 100;

/** The type a row holds, or null for one a later version of the site wrote. */
function typeIn(stored: string): SecurityEventType | null {
  return SECURITY_EVENT_TYPES.find((type) => type === stored) ?? null;
}

/**
 * Builds the log on a Prisma client.
 *
 * @param client - the client to read and write through: the app's, or a test's
 */
export function prismaSecurityLog(
  client: Pick<PrismaClient, "securityEvent">
): SecurityLog {
  return {
    async record(userId, { at, ...event }) {
      await client.securityEvent.create({
        data: { userId, ...event, createdAt: at },
      });
    },
    async latest(userId, since, atMost) {
      try {
        const rows = await client.securityEvent.findMany({
          where: { userId, createdAt: { gte: since } },
          orderBy: { createdAt: "desc" },
          take: atMost,
          select: {
            type: true,
            method: true,
            browser: true,
            os: true,
            country: true,
            createdAt: true,
          },
        });
        return rows.flatMap(({ type, method, createdAt, ...place }) => {
          const known = typeIn(type);
          return known === null
            ? []
            : [
                {
                  type: known,
                  method: signInMethodIn(method),
                  ...place,
                  at: createdAt,
                },
              ];
        });
      } catch (error) {
        if (!isMissingTable(error)) throw error;
        return null;
      }
    },
    async forget(before) {
      await client.securityEvent.deleteMany({
        where: { createdAt: { lt: before } },
        limit: SWEPT_AT_ONCE,
      });
    },
  };
}

/** The log the app writes. */
export const securityLog = prismaSecurityLog(prisma);
