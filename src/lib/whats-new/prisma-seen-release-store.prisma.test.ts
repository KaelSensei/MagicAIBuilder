// @vitest-environment node
/**
 * Runs the seen release store contract against the Prisma adapter on a real
 * PostgreSQL. Opt-in, as `prisma-security-log.prisma.test.ts` is: it runs only
 * when `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every
 * migration applied, and never reads `DATABASE_URL`. It deletes the accounts it
 * created.
 *
 * The last cases drop the table inside a transaction they undo: production is
 * so between the code and its migration, and accounts must keep working then.
 */
import { randomUUID } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prismaSeenReleaseStore } from "./prisma-seen-release-store";
import {
  SEEN_RELEASE_STORE_CASES,
  type SeenReleaseStoreHarness,
} from "./testing/seen-release-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL ?? "";

const anEmail = () => `${randomUUID()}@seen-release-contract.test`;

describe.skipIf(databaseUrl === "")("Prisma seen release store", () => {
  let client: PrismaClient;
  let harness: SeenReleaseStoreHarness;
  const seeded: string[] = [];

  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl });
    harness = {
      store: prismaSeenReleaseStore(client),
      seedAccount: async () => {
        const user = await client.user.create({ data: { email: anEmail() } });
        seeded.push(user.id);
        return user.id;
      },
      deleteAccount: async (id) => {
        await client.user.delete({ where: { id } });
      },
    };
  });
  afterAll(async () => {
    await client.user.deleteMany({ where: { id: { in: seeded } } });
    await client.$disconnect();
  });

  it.each(SEEN_RELEASE_STORE_CASES)("$name", ({ run }) => run(harness));

  /** Runs `use` with the table away, then puts everything back. */
  async function beforeTheMigration(
    use: (tx: Prisma.TransactionClient) => Promise<void>
  ): Promise<void> {
    const undo = new Error("undo");
    const run = client.$transaction(async (tx) => {
      await tx.$executeRaw`DROP TABLE "ReleaseNotesSeen"`;
      await use(tx);
      throw undo;
    });
    await expect(run).rejects.toBe(undo);
  }

  it("says nothing of a visit before the migration", async () => {
    await beforeTheMigration(async (tx) => {
      expect(await prismaSeenReleaseStore(tx).read("anyone")).toBeNull();
    });
  });

  it("keeps nothing of a visit before the migration, and does not fail", async () => {
    await beforeTheMigration(async (tx) => {
      await prismaSeenReleaseStore(tx).markSeen("anyone", {
        version: "0.1.0",
        olderVersions: [],
      });
    });
  });

  it("leaves accounts whole before the migration: created, read and deleted", async () => {
    await beforeTheMigration(async (tx) => {
      const { id } = await tx.user.create({ data: { email: anEmail() } });
      // Whole rows, as Auth.js's adapter, the sign-up and the deletion read them.
      expect(await tx.user.findUnique({ where: { id } })).not.toBeNull();
      await tx.user.delete({ where: { id } });
      expect(await tx.user.findUnique({ where: { id } })).toBeNull();
    });
  });
});
