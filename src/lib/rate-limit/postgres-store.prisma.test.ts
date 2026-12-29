// @vitest-environment node
/**
 * The rate-limit store contract on a real PostgreSQL, where the row lock and
 * the database's clock do their work, and what the table then holds.
 *
 * Opt-in, as `src/lib/social/username-filter.prisma.test.ts` is: it runs only
 * when `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every
 * migration applied. It empties `RateLimitCounter`, and renames it for the
 * length of one test.
 *
 * ```sh
 * CONTRACT_TEST_DATABASE_URL=postgresql://… npx vitest run src/lib/rate-limit/postgres-store.prisma.test.ts
 * ```
 */
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createInstanceRateLimitStore } from "./instance-store";
import { createPostgresRateLimitStore } from "./postgres-store";
import type { RateLimitStore } from "./rate-limit-store";
import { createResilientRateLimitStore } from "./resilient-store";
import { RATE_LIMIT_STORE_CONTRACT_CASES } from "./testing/rate-limit-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;
const RULE = { kind: "window", requests: 2, windowMs: 60_000 } as const;
const ADDRESS = { scope: "test", subject: "player@example.com" };

describe.skipIf(!databaseUrl)("the rate-limit store on PostgreSQL", () => {
  let db: PrismaClient;
  /** What a second server instance would hold: its own connections. */
  let otherDb: PrismaClient;
  let store: RateLimitStore;

  /** Time passes for the rows: PostgreSQL's own clock cannot be moved. */
  async function advance(ms: number): Promise<void> {
    await db.$executeRaw`
      UPDATE "RateLimitCounter" SET
        "expiresAt" = "expiresAt" - ${ms}::double precision * interval '1 millisecond',
        "blockedUntil" = "blockedUntil" - ${ms}::double precision * interval '1 millisecond'`;
  }

  // A skipped suite still runs this body to list its cases, and must not build a client.
  beforeAll(() => {
    db = new PrismaClient({ datasourceUrl: databaseUrl, log: [] });
    otherDb = new PrismaClient({ datasourceUrl: databaseUrl, log: [] });
    store = createPostgresRateLimitStore({
      db,
      secret: "test",
      random: () => 1,
    });
  });
  beforeEach(async () => {
    await db.rateLimitCounter.deleteMany();
  });
  afterAll(async () => {
    await db.rateLimitCounter.deleteMany();
    await Promise.all([db.$disconnect(), otherDb.$disconnect()]);
  });

  it.each(RATE_LIMIT_STORE_CONTRACT_CASES)("$name", ({ run }) =>
    run({ store, advance })
  );

  it("counts for two instances together", async () => {
    const other = createPostgresRateLimitStore({ db: otherDb, secret: "test" });

    const decisions = await Promise.all(
      Array.from({ length: 20 }, (_, sent) =>
        (sent % 2 === 0 ? store : other).hit(ADDRESS, RULE)
      )
    );

    expect(decisions.filter(({ allowed }) => allowed)).toHaveLength(2);
  });

  // The column keeps milliseconds, and a time rounded up is still to come.
  it("lets a second request through at once when the first wait is none", async () => {
    const NO_FIRST_WAIT = {
      kind: "slowdown",
      waitsMs: [0, 60_000],
      forgetAfterMs: 600_000,
    } as const;
    const seconds: boolean[] = [];

    for (let nth = 0; nth < 20; nth += 1) {
      // The clock of a transaction stands still: the two requests come at the same instant.
      await db.$transaction(async (tx) => {
        const sameInstant = createPostgresRateLimitStore({
          db: tx,
          secret: "test",
          random: () => 1,
        });
        const key = { scope: "test", subject: `player ${nth}` };
        await sameInstant.hit(key, NO_FIRST_WAIT);
        seconds.push((await sameInstant.hit(key, NO_FIRST_WAIT)).allowed);
      });
    }

    expect(seconds).toEqual(seconds.map(() => true));
  });

  it("holds no address in clear", async () => {
    await store.hit(ADDRESS, RULE);

    const rows = await db.rateLimitCounter.findMany();

    expect(rows).toHaveLength(1);
    expect(rows[0]?.id).toMatch(/^test:[\w-]{43}$/);
    expect(JSON.stringify(rows)).not.toContain("example");
  });

  it("deletes the old rows of others now and then, and keeps the live ones", async () => {
    await store.hit({ scope: "test", subject: "gone" }, RULE);
    await advance(RULE.windowMs);
    await store.hit({ scope: "test", subject: "here" }, RULE);
    const sweeping = createPostgresRateLimitStore({
      db,
      secret: "test",
      random: () => 0,
    });

    await sweeping.hit(ADDRESS, RULE);

    expect(await db.rateLimitCounter.count()).toBe(2);
  });

  it("falls back to the instance's memory while the table does not exist", async () => {
    const failures: unknown[] = [];
    const resilient = createResilientRateLimitStore({
      shared: store,
      instance: createInstanceRateLimitStore(),
      onFailure: (cause) => failures.push(cause),
    });
    await db.$executeRaw`ALTER TABLE "RateLimitCounter" RENAME TO "RateLimitAway"`;
    try {
      const decisions = [
        await resilient.hit(ADDRESS, RULE),
        await resilient.hit(ADDRESS, RULE),
        await resilient.hit(ADDRESS, RULE),
      ];
      expect(decisions.map(({ allowed }) => allowed)).toEqual([
        true,
        true,
        false,
      ]);
      expect(failures).toHaveLength(1);
    } finally {
      await db.$executeRaw`ALTER TABLE "RateLimitAway" RENAME TO "RateLimitCounter"`;
    }
  });
});
