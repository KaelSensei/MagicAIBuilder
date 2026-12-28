/**
 * The rate-limit counters in one PostgreSQL table, shared by every server
 * instance.
 *
 * Shared kernel, server only. One counter is one row of `RateLimitCounter`.
 * A request is counted by a single upsert, so two instances cannot both take
 * the last place: PostgreSQL locks the row, and checks the `WHERE` again on
 * what the other one wrote (`INSERT … ON CONFLICT DO UPDATE`,
 * https://www.postgresql.org/docs/16/sql-insert.html, read 2026-12-26). The
 * database's clock is the only one: the instances' clocks can differ.
 *
 * @module rate-limit/postgres-store
 */
import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import { counterId } from "./counter-id";
import type {
  RateLimitDecision,
  RateLimitRule,
  RateLimitStore,
} from "./rate-limit-store";

/** One counted request in this many also deletes old rows. */
const SWEEP_ONE_IN = 100;

/**
 * Rows one sweep deletes at most. A request adds one row at most, so a hundred
 * requests add fewer than this and the table shrinks back to its live rows.
 */
const SWEPT_AT_ONCE = 500;

/** The wait told when the row that refused is gone a moment later. */
const SHORTEST_WAIT_MS = 1;

/** What the store needs of its surroundings. */
export interface PostgresRateLimitStoreOptions {
  readonly db: Pick<PrismaClient, "$queryRaw" | "$executeRaw">;
  /** Hides the subject of every counter (`counter-id.ts`). */
  readonly secret: string;
  /** A number from 0 up to 1, which decides when to sweep. */
  readonly random?: () => number;
}

/** `now()` plus a number of milliseconds. */
function fromNow(ms: Prisma.Sql | number): Prisma.Sql {
  return Prisma.sql`now() + ${ms}::double precision * interval '1 millisecond'`;
}

/**
 * The end of a wait, rounded down to the millisecond its column keeps. PostgreSQL rounds to the
 * nearest one, so a wait of none could end after the request that follows it at once.
 */
function waitEnd(ms: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`date_trunc('milliseconds', ${fromNow(ms)})`;
}

const EXPIRED = Prisma.sql`held."expiresAt" <= now()`;
const COUNT_AFTER = Prisma.sql`CASE WHEN ${EXPIRED} THEN 1 ELSE held."count" + 1 END`;

/** Counts a request and returns its row, or returns no row when the rule refuses it. */
function countStatement(id: string, rule: RateLimitRule): Prisma.Sql {
  switch (rule.kind) {
    case "window":
      return Prisma.sql`
        INSERT INTO "RateLimitCounter" AS held ("id", "count", "blockedUntil", "expiresAt")
        VALUES (${id}, 1, now(), ${fromNow(rule.windowMs)})
        ON CONFLICT ("id") DO UPDATE SET
          "count" = ${COUNT_AFTER},
          "expiresAt" = CASE WHEN ${EXPIRED} THEN EXCLUDED."expiresAt" ELSE held."expiresAt" END
        WHERE ${EXPIRED} OR held."count" < ${rule.requests}::int
        RETURNING "count"`;
    case "slowdown": {
      const waits = Prisma.sql`${[...rule.waitsMs]}::double precision[]`;
      const wait = Prisma.sql`(${waits})[LEAST(${COUNT_AFTER}, ${rule.waitsMs.length}::int)]`;
      return Prisma.sql`
        INSERT INTO "RateLimitCounter" AS held ("id", "count", "blockedUntil", "expiresAt")
        VALUES (${id}, 1, ${waitEnd(Prisma.sql`(${waits})[1]`)}, ${fromNow(rule.forgetAfterMs)})
        ON CONFLICT ("id") DO UPDATE SET
          "count" = ${COUNT_AFTER},
          "blockedUntil" = ${waitEnd(wait)},
          "expiresAt" = EXCLUDED."expiresAt"
        WHERE ${EXPIRED} OR held."blockedUntil" <= now()
        RETURNING "count"`;
    }
    default: {
      const unhandled: never = rule;
      return unhandled;
    }
  }
}

/** @returns the shared store */
export function createPostgresRateLimitStore({
  db,
  secret,
  random = Math.random,
}: PostgresRateLimitStoreOptions): RateLimitStore {
  /** Deletes some rows nobody needs. Rows another sweep holds are left to it. */
  async function sweep(): Promise<void> {
    await db.$executeRaw`
      DELETE FROM "RateLimitCounter" WHERE "id" IN (
        SELECT "id" FROM "RateLimitCounter" WHERE "expiresAt" <= now()
        LIMIT ${SWEPT_AT_ONCE}::int FOR UPDATE SKIP LOCKED
      )`;
  }

  /** Read after the refusal: the decision is made, only its wait is asked for. */
  async function refusal(
    id: string,
    rule: RateLimitRule
  ): Promise<RateLimitDecision> {
    const opensAt =
      rule.kind === "window"
        ? Prisma.sql`"expiresAt"`
        : Prisma.sql`"blockedUntil"`;
    const [held] = await db.$queryRaw<{ readonly waitMs: number }[]>`
      SELECT (EXTRACT(EPOCH FROM ${opensAt} - now()) * 1000)::double precision AS "waitMs"
      FROM "RateLimitCounter" WHERE "id" = ${id}`;
    return {
      allowed: false,
      retryAfterMs: Math.max(held?.waitMs ?? 0, SHORTEST_WAIT_MS),
    };
  }

  return {
    async hit(key, rule) {
      const id = counterId(key, secret);
      const counted = await db.$queryRaw<unknown[]>(countStatement(id, rule));
      if (counted.length === 0) return refusal(id, rule);
      if (random() * SWEEP_ONE_IN < 1) await sweep();
      return { allowed: true };
    },
    async giveBack(key) {
      await db.$executeRaw`
        UPDATE "RateLimitCounter" SET "count" = "count" - 1
        WHERE "id" = ${counterId(key, secret)} AND "count" > 0`;
    },
    async clear(key) {
      await db.$executeRaw`
        DELETE FROM "RateLimitCounter" WHERE "id" = ${counterId(key, secret)}`;
    },
    async remember(key, forMs) {
      await db.$executeRaw`
        INSERT INTO "RateLimitCounter" AS held ("id", "count", "blockedUntil", "expiresAt")
        VALUES (${counterId(key, secret)}, 0, now(), ${fromNow(forMs)})
        ON CONFLICT ("id") DO UPDATE SET
          "expiresAt" = GREATEST(held."expiresAt", EXCLUDED."expiresAt")`;
    },
    async remembers(key) {
      const marks = await db.$queryRaw<unknown[]>`
        SELECT 1 FROM "RateLimitCounter"
        WHERE "id" = ${counterId(key, secret)} AND "expiresAt" > now()`;
      return marks.length > 0;
    },
  };
}
