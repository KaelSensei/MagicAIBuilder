// @vitest-environment node
/**
 * Runs the wanted item store contract against the Prisma adapter on a real
 * PostgreSQL, where the unique index and the lock settle what is sent at once.
 *
 * Opt-in: it runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway
 * database with every migration applied, and never reads `DATABASE_URL`. It
 * deletes the accounts it created.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isMissingTable } from "@/lib/db/prisma-errors";
import { prismaWantedItemStore } from "./prisma-wanted-item-store";
import {
  WANTED_ITEM_STORE_CASES,
  type WantedItemStoreHarness,
} from "./testing/wanted-item-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL ?? "";

const anEmail = () => `${randomUUID()}@wanted-item-contract.test`;

describe.skipIf(databaseUrl === "")("Prisma wanted item store", () => {
  let client: PrismaClient;
  let harness: WantedItemStoreHarness;
  const seeded: string[] = [];

  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl });
    harness = {
      store: prismaWantedItemStore(client),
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

  it.each(WANTED_ITEM_STORE_CASES)("$name", ({ run }) => run(harness));

  it("leaves accounts whole before the migration, and says that the table is missing", async () => {
    const undo = new Error("undo");
    const run = client.$transaction(async (tx) => {
      // It came later and points at the table, which PostgreSQL then refuses to drop.
      await tx.$executeRaw`DROP TABLE "GiftReservation"`;
      await tx.$executeRaw`DROP TABLE "WantedItem"`;
      const { id } = await tx.user.create({ data: { email: anEmail() } });
      // Whole rows, as Auth.js's adapter, the sign-up and the deletion read them.
      expect(await tx.user.findUnique({ where: { id } })).not.toBeNull();
      await tx.user.delete({ where: { id } });
      const refusal = await tx.wantedItem
        .count()
        .catch((error: unknown) => error);
      expect(isMissingTable(refusal)).toBe(true);
      throw undo;
    });
    await expect(run).rejects.toBe(undo);
  });
});
