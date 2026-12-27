// @vitest-environment node
/**
 * Runs the security log contract against the Prisma adapter on a real
 * PostgreSQL. Opt-in, as `prisma-session-store.prisma.test.ts` is: it runs only
 * when `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every
 * migration applied, and never reads `DATABASE_URL`. It deletes the accounts it
 * created.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { queryCounter, type QueryCounter } from "@/test/query-counter";
import { prismaSecurityLog } from "./prisma-security-log";
import {
  SECURITY_LOG_CONTRACT_CASES,
  type SecurityLogHarness,
} from "./testing/security-log-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL ?? "";

describe.skipIf(databaseUrl === "")("Prisma security log, contract", () => {
  let counter: QueryCounter;
  let harness: SecurityLogHarness;
  const seeded: string[] = [];

  beforeAll(() => {
    counter = queryCounter(databaseUrl);
    harness = {
      log: prismaSecurityLog(counter.client),
      seedAccount: async () => {
        const email = `${randomUUID()}@security-log-contract.test`;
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

  it.each(SECURITY_LOG_CONTRACT_CASES)("$name", ({ run }) => run(harness));

  it("leaves out a line whose type a later version of the site wrote", async () => {
    const userId = await harness.seedAccount();
    await counter.client.securityEvent.create({
      data: { userId, type: "from-a-later-version" },
    });

    expect(await harness.log.latest(userId, new Date(0), 10)).toEqual([]);
  });

  it("says that there is no log before the migration created it", async () => {
    const undo = new Error("undo");

    const read = counter.client.$transaction(async (tx) => {
      await tx.$executeRaw`ALTER TABLE "SecurityEvent" RENAME TO "SecurityEventAway"`;
      const log = prismaSecurityLog(tx);
      expect(await log.latest("anyone", new Date(0), 10)).toBeNull();
      throw undo;
    });

    await expect(read).rejects.toBe(undo);
  });
});
