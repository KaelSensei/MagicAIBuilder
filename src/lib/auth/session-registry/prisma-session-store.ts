/**
 * The PostgreSQL adapter of the session store port.
 *
 * Identity context, infrastructure. Checking a session is one statement by two
 * primary or unique keys: it takes the place of the account look-up every
 * signed-in request already made, so it adds no round trip. Prisma would send
 * two statements for the same read, one per table.
 *
 * @module auth/session-registry/prisma-session-store
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isMissingTable } from "@/lib/db/prisma-errors";
import { prismaOwnSessions } from "./prisma-own-sessions";
import type { SessionAccount, SessionStore } from "./session-store";

/** Rows one sweep deletes at most. A sign-in adds one, so the table shrinks back. */
const SWEPT_AT_ONCE = 100;

/** The account's columns a signed-in request reads. */
export const SESSION_ACCOUNT_SELECT = {
  id: true,
  name: true,
  email: true,
  image: true,
  createdAt: true,
  onboardingDone: true,
} as const;

/** One row of the check: the account, and its session's columns or nulls. */
interface CheckedRow extends SessionAccount {
  readonly lastSeenAt: Date | null;
  readonly absoluteExpiresAt: Date | null;
  readonly revokedAt: Date | null;
  readonly reauthenticatedAt: Date | null;
}

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to read and write through: the app's, or a test's
 */
export function prismaSessionStore(
  client: Pick<PrismaClient, "$queryRaw" | "user" | "userSession">
): SessionStore {
  return {
    ...prismaOwnSessions(client),
    async find({ userId, sid }) {
      try {
        const [row] = await client.$queryRaw<CheckedRow[]>`
          SELECT account."id", account."name", account."email", account."image",
                 account."createdAt", account."onboardingDone",
                 held."lastSeenAt", held."absoluteExpiresAt", held."revokedAt",
                 held."reauthenticatedAt"
          FROM "User" account
          LEFT JOIN "UserSession" held
            ON held."sid" = ${sid} AND held."userId" = account."id"
          WHERE account."id" = ${userId}`;
        return row === undefined ? null : foundIn(row);
      } catch (error) {
        if (!isMissingTable(error)) throw error;
        const account = await client.user.findUnique({
          where: { id: userId },
          select: SESSION_ACCOUNT_SELECT,
        });
        return account && { account, record: "no-registry" };
      }
    },
    async open(session) {
      await client.userSession.createMany({
        data: { ...session, lastSeenAt: session.createdAt },
        skipDuplicates: true,
      });
    },
    async touch({ userId, sid }, now) {
      await client.userSession.updateMany({
        where: { sid, userId, revokedAt: null, lastSeenAt: { lt: now } },
        data: { lastSeenAt: now },
      });
    },
    async prove({ userId, sid }, now) {
      try {
        const { count } = await client.userSession.updateMany({
          where: { sid, userId, revokedAt: null },
          data: { reauthenticatedAt: now },
        });
        return count > 0;
      } catch (error) {
        if (!isMissingTable(error)) throw error;
        return false;
      }
    },
    async revoke({ userId, sid }, reason, now) {
      await client.userSession.updateMany({
        where: { sid, userId, revokedAt: null },
        data: { revokedAt: now, revokedReason: reason },
      });
    },
    async forgetExpired(before) {
      await client.userSession.deleteMany({
        where: { absoluteExpiresAt: { lt: before } },
        limit: SWEPT_AT_ONCE,
      });
    },
  };
}

function foundIn({
  lastSeenAt,
  absoluteExpiresAt,
  revokedAt,
  reauthenticatedAt,
  ...account
}: CheckedRow) {
  return {
    account,
    record:
      lastSeenAt === null || absoluteExpiresAt === null
        ? null
        : { lastSeenAt, absoluteExpiresAt, revokedAt, reauthenticatedAt },
  };
}

/** The store the app keeps its sessions in. */
export const sessionStore = prismaSessionStore(prisma);
