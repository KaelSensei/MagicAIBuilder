// @vitest-environment node
/**
 * Runs the session store contract against the Prisma adapter on a real
 * PostgreSQL, and pins what only a database can show: the cost of a check, and
 * a site that runs before its migration.
 *
 * Opt-in. It runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway
 * database with every migration applied, and it never reads `DATABASE_URL`. It
 * deletes the accounts it created.
 *
 * ```
 * CONTRACT_TEST_DATABASE_URL=postgresql://… npx vitest run src/lib/auth/session-registry/prisma-session-store.prisma.test.ts
 * ```
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prismaSecurityLog } from "@/lib/auth/security-log/prisma-security-log";
import { queryCounter, type QueryCounter } from "@/test/query-counter";
import { prismaSessionStore } from "./prisma-session-store";
import {
  SESSION_STORE_CONTRACT_CASES,
  type SessionStoreHarness,
} from "./testing/session-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL ?? "";

describe.skipIf(databaseUrl === "")("Prisma session store, contract", () => {
  // Built in `beforeAll`: a skipped suite still runs this body to list its cases.
  let counter: QueryCounter;
  let harness: SessionStoreHarness;
  const seeded: string[] = [];

  beforeAll(() => {
    counter = queryCounter(databaseUrl);
    harness = {
      store: prismaSessionStore(counter.client),
      log: prismaSecurityLog(counter.client),
      seedAccount: async () => {
        const email = `${randomUUID()}@session-contract.test`;
        const user = await counter.client.user.create({ data: { email } });
        seeded.push(user.id);
        return user.id;
      },
      deleteAccount: async (id) => {
        await counter.client.user.delete({ where: { id } });
      },
    };
  });
  afterAll(async () => {
    await counter.client.user.deleteMany({ where: { id: { in: seeded } } });
    await counter.client.$disconnect();
  });

  it.each(SESSION_STORE_CONTRACT_CASES)("$name", ({ run }) => run(harness));

  it("checks a session and its account in one statement", async () => {
    const userId = await harness.seedAccount();

    const { statements } = await counter.record(() =>
      harness.store.find({ userId, sid: "any" })
    );

    expect(statements).toHaveLength(1);
  });

  it("ends every other session and logs them in one statement", async () => {
    const userId = await harness.seedAccount();

    const { statements } = await counter.record(() =>
      harness.store.endOthers({ userId, sid: "any" }, new Date())
    );

    expect(statements).toHaveLength(1);
  });

  it("keeps dates in UTC when the database's session has another time zone", async () => {
    const userId = await harness.seedAccount();
    const now = new Date("2026-12-27T12:00:00.000Z");
    await counter.client.userSession.create({
      data: {
        userId,
        sid: `${userId}-zone`,
        createdAt: now,
        lastSeenAt: now,
        absoluteExpiresAt: new Date(now.getTime() + 60_000),
      },
    });

    await counter.client.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL TIME ZONE 'Asia/Tokyo'`;
      const store = prismaSessionStore(tx);
      expect(await store.endOthers({ userId, sid: "any" }, now)).toBe(1);
    });

    expect(
      await counter.client.userSession.findMany({
        where: { userId },
        select: { revokedAt: true },
      })
    ).toEqual([{ revokedAt: now }]);
  });

  it("still ends sessions before the migration created the log", async () => {
    const userId = await harness.seedAccount();
    const now = new Date();
    const absoluteExpiresAt = new Date(now.getTime() + 60_000);
    await counter.client.userSession.createMany({
      data: ["one", "two", "asks"].map((name) => ({
        userId,
        sid: `${userId}-${name}`,
        absoluteExpiresAt,
      })),
    });
    const undo = new Error("undo");

    const ended = counter.client.$transaction(async (tx) => {
      await tx.$executeRaw`ALTER TABLE "SecurityEvent" RENAME TO "SecurityEventAway"`;
      const store = prismaSessionStore({
        $queryRaw: tx.$queryRaw.bind(tx),
        user: tx.user,
        // As above: the fallback writes on the other connection.
        userSession: counter.client.userSession,
      });
      const asking = { userId, sid: `${userId}-asks` };
      expect(await store.endOthers(asking, now)).toBe(2);
      throw undo;
    });

    await expect(ended).rejects.toBe(undo);
  });

  it("still finds the account before the migration created the table", async () => {
    const userId = await harness.seedAccount();
    const undo = new Error("undo");

    const found = counter.client.$transaction(async (tx) => {
      // The failed statement aborts a transaction, so the fallback reads on
      // the other connection; the renamed table is back when this one ends.
      await tx.$executeRaw`ALTER TABLE "UserSession" RENAME TO "UserSessionAway"`;
      const store = prismaSessionStore({
        $queryRaw: tx.$queryRaw.bind(tx),
        user: counter.client.user,
        userSession: tx.userSession,
      });
      expect(await store.find({ userId, sid: "any" })).toMatchObject({
        account: { id: userId },
        record: "no-registry",
      });
      throw undo;
    });

    await expect(found).rejects.toBe(undo);
  });
});
