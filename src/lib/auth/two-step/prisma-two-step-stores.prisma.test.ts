// @vitest-environment node
/**
 * Runs the contracts of the two-step stores against the Prisma adapters on a
 * real PostgreSQL, and pins what only a database can show: a write that fails
 * takes the others back, and the site works before the migration.
 *
 * Opt-in, as `prisma-session-store.prisma.test.ts` is: it runs only when
 * `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every migration
 * applied, and never reads `DATABASE_URL`. It deletes the accounts it created.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prismaSecurityLog } from "@/lib/auth/security-log/prisma-security-log";
import { prismaSessionStore } from "@/lib/auth/session-registry/prisma-session-store";
import { prismaPendingStore } from "./prisma-pending-store";
import { prismaTwoStepStore } from "./prisma-two-step-store";
import { PENDING_STORE_CONTRACT_CASES } from "./testing/pending-store-contract";
import type { TwoStepStore } from "./two-step-store";
import {
  turnedOn,
  TWO_STEP_STORE_CONTRACT_CASES,
  type TwoStepStoreHarness,
} from "./testing/two-step-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Prisma two-step stores, contract", () => {
  let client: PrismaClient;
  let harness: TwoStepStoreHarness;
  const seeded: string[] = [];

  const seedHolder = async () => {
    const holder = await client.user.create({
      data: { email: `${randomUUID()}@two-step-contract.test` },
      select: { id: true, email: true, name: true, image: true },
    });
    seeded.push(holder.id);
    return holder;
  };

  // A skipped suite still runs this body to list its cases, and must not build a client.
  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl, log: [] });
    harness = {
      store: prismaTwoStepStore(client),
      pending: prismaPendingStore(client),
      sessions: prismaSessionStore(client),
      log: prismaSecurityLog(client),
      seedAccount: async () => (await seedHolder()).id,
    };
  });
  afterAll(async () => {
    await client.user.deleteMany({ where: { id: { in: seeded } } });
    await client.$disconnect();
  });

  it.each(TWO_STEP_STORE_CONTRACT_CASES)("two-step: $name", ({ run }) =>
    run(harness)
  );

  it.each(PENDING_STORE_CONTRACT_CASES)("pending: $name", ({ run }) =>
    run({ pending: harness.pending, seedHolder })
  );

  it("keeps a recovery code whose use could not be logged", async () => {
    const userId = await turnedOn(harness);
    const place = { browser: "a\u0000b", os: null, country: null };
    const at = new Date();
    await expect(
      harness.store.spendRecoveryCode(userId, "hash-1", { place, at })
    ).rejects.toThrow();
    const status = await harness.store.statusOf(userId);
    expect(status?.recoveryCodesLeft).toBe(3);
  });

  it("deletes everything with the account", async () => {
    const userId = await turnedOn(harness);
    await client.user.delete({ where: { id: userId } });
    expect(await client.totpFactor.count({ where: { userId } })).toBe(0);
    expect(await client.recoveryCode.count({ where: { userId } })).toBe(0);
  });

  // One read a case: PostgreSQL refuses every statement of a transaction after an error.
  it.each<
    [string, (store: TwoStepStore, userId: string) => Promise<unknown>, unknown]
  >([
    ["is off", (store, userId) => store.factorOf(userId), null],
    ["has no status", (store, userId) => store.statusOf(userId), null],
  ])("%s before the migration", async (_what, read, expected) => {
    const userId = await harness.seedAccount();
    const undo = new Error("undo");
    const attempt = client.$transaction(async (tx) => {
      await tx.$executeRaw`ALTER TABLE "TotpFactor" RENAME TO "Away"`;
      const store = prismaTwoStepStore({
        $transaction: client.$transaction,
        totpFactor: tx.totpFactor,
        recoveryCode: tx.recoveryCode,
      });
      expect(await read(store, userId)).toBe(expected);
      throw undo;
    });
    await expect(attempt).rejects.toBe(undo);
  });
});
