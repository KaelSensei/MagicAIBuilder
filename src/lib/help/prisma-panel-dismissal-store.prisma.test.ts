// @vitest-environment node
/**
 * Runs the panel dismissal store contract against the Prisma adapter on a real
 * PostgreSQL. Opt-in, as `prisma-seen-release-store.prisma.test.ts` is: it runs
 * only when `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every
 * migration applied, and never reads `DATABASE_URL`. It deletes the accounts it
 * created.
 *
 * The last cases drop the table inside a transaction they undo: production is
 * so between the code and its migration, and accounts must keep working then.
 */
import { randomUUID } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prismaPanelDismissalStore } from "./prisma-panel-dismissal-store";
import {
  PANEL_DISMISSAL_STORE_CASES,
  type PanelDismissalStoreHarness,
} from "./testing/panel-dismissal-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL ?? "";

const anEmail = () => `${randomUUID()}@panel-dismissal-contract.test`;

describe.skipIf(databaseUrl === "")("Prisma panel dismissal store", () => {
  let client: PrismaClient;
  let harness: PanelDismissalStoreHarness;
  const seeded: string[] = [];

  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl });
    harness = {
      store: prismaPanelDismissalStore(client),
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

  it.each(PANEL_DISMISSAL_STORE_CASES)("$name", ({ run }) => run(harness));

  it("leaves out a panel the site no longer has", async () => {
    const userId = await harness.seedAccount();
    await client.helpPanelDismissal.create({
      data: { userId, panel: "a-panel-of-the-past" },
    });

    expect(await harness.store.read(userId)).toEqual([]);
  });

  /** Runs `use` with the table away, then puts everything back. */
  async function beforeTheMigration(
    use: (tx: Prisma.TransactionClient) => Promise<void>
  ): Promise<void> {
    const undo = new Error("undo");
    const run = client.$transaction(async (tx) => {
      await tx.$executeRaw`DROP TABLE "HelpPanelDismissal"`;
      await use(tx);
      throw undo;
    });
    await expect(run).rejects.toBe(undo);
  }

  it("cannot tell what was dismissed before the migration", async () => {
    await beforeTheMigration(async (tx) => {
      expect(await prismaPanelDismissalStore(tx).read("anyone")).toBeNull();
    });
  });

  it("says before the migration that it keeps no dismissal", async () => {
    await beforeTheMigration(async (tx) => {
      const store = prismaPanelDismissalStore(tx);
      expect(await store.dismiss("anyone", "collection")).toBe(false);
    });
    await beforeTheMigration(async (tx) => {
      expect(await prismaPanelDismissalStore(tx).showAgain("anyone")).toBe(
        false
      );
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
