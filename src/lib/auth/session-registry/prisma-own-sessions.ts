/**
 * The part of the PostgreSQL session store that works on an account's sessions
 * together: the list its owner sees, and ending the others.
 *
 * Identity context, infrastructure. Every statement names the account next to
 * the session, so no caller can reach another player's.
 *
 * @module auth/session-registry/prisma-own-sessions
 */
import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import { isMissingTable } from "@/lib/db/prisma-errors";
import { idleSince } from "./session-lifetime";
import type {
  RevocationReason,
  SessionKey,
  SessionStore,
} from "./session-store";
import { signInMethodIn } from "./sign-in-method";

/** The columns of the owner's list. `sid` only tells which one asks. */
const OWN_SESSION_SELECT = {
  id: true,
  sid: true,
  method: true,
  browser: true,
  os: true,
  country: true,
  createdAt: true,
  lastSeenAt: true,
} as const;

const ENDED_BY_PLAYER: RevocationReason = "ended-by-player";
const REPLACED: RevocationReason = "replaced";

/** The rows of sessions that stand at `now`: `isLive`, as a query. */
function liveAt(now: Date) {
  return {
    revokedAt: null,
    lastSeenAt: { gt: idleSince(now) },
    absoluteExpiresAt: { gt: now },
  };
}

/**
 * A date as the columns hold it: in UTC, without a zone. A bare parameter would
 * be turned into the time zone of the database's session.
 */
function inUtc(date: Date): Prisma.Sql {
  return Prisma.sql`(${date}::timestamptz AT TIME ZONE 'UTC')`;
}

/**
 * Ends the account's other sessions and writes a line of the security log for
 * each, as one statement: both happen, or neither. It names the same rows as
 * `liveAt`.
 */
function endAndLog({ userId, sid }: SessionKey, now: Date, only?: string) {
  const one =
    only === undefined ? Prisma.empty : Prisma.sql`AND "id" = ${only}`;
  const at = inUtc(now);
  return Prisma.sql`
    WITH ended AS (
      UPDATE "UserSession"
      SET "revokedAt" = ${at}, "revokedReason" = ${ENDED_BY_PLAYER}
      WHERE "userId" = ${userId} AND "sid" <> ${sid} AND "revokedAt" IS NULL
        AND "lastSeenAt" > ${inUtc(idleSince(now))}
        AND "absoluteExpiresAt" > ${at} ${one}
      RETURNING "browser", "os", "country"
    ), logged AS (
      INSERT INTO "SecurityEvent"
        ("id", "userId", "type", "browser", "os", "country", "createdAt")
      SELECT gen_random_uuid()::text, ${userId}, 'session-ended',
             "browser", "os", "country", ${at}
      FROM ended
    )
    SELECT count(*)::int AS "count" FROM ended`;
}

/**
 * Builds these calls on a Prisma client.
 *
 * @param client - the client to read and write through: the app's, or a test's
 */
export function prismaOwnSessions(
  client: Pick<PrismaClient, "$queryRaw" | "userSession">
): Pick<SessionStore, "replace" | "listLive" | "endOthers"> {
  return {
    async replace({ userId, sid }, deviceId, now) {
      await client.userSession.updateMany({
        where: { userId, deviceId, sid: { not: sid }, revokedAt: null },
        data: { revokedAt: now, revokedReason: REPLACED },
      });
    },
    async listLive({ userId, sid }, now) {
      try {
        const rows = await client.userSession.findMany({
          where: { userId, ...liveAt(now) },
          orderBy: { lastSeenAt: "desc" },
          select: OWN_SESSION_SELECT,
        });
        const own = rows.map(({ sid: name, method, ...row }) => ({
          ...row,
          method: signInMethodIn(method),
          isCurrent: name === sid,
        }));
        return [
          ...own.filter(({ isCurrent }) => isCurrent),
          ...own.filter(({ isCurrent }) => !isCurrent),
        ];
      } catch (error) {
        if (!isMissingTable(error)) throw error;
        return null;
      }
    },
    async endOthers(key, now, only) {
      try {
        const [ended] = await client.$queryRaw<{ readonly count: number }[]>(
          endAndLog(key, now, only)
        );
        return ended?.count ?? 0;
      } catch (error) {
        if (!isMissingTable(error)) throw error;
        // The statement above did nothing: PostgreSQL refuses it as a whole.
        const { count } = await client.userSession.updateMany({
          where: {
            userId: key.userId,
            sid: { not: key.sid },
            id: only,
            ...liveAt(now),
          },
          data: { revokedAt: now, revokedReason: ENDED_BY_PLAYER },
        });
        return count;
      }
    },
  };
}
