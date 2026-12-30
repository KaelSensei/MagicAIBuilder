// @vitest-environment node
/**
 * Runs the contracts of the gift settings and the gift items against the Prisma adapters on a real
 * PostgreSQL, where the unique indexes and the row locks settle what is sent at once.
 *
 * Opt-in: it runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway
 * database with every migration applied, and never reads `DATABASE_URL`. It
 * deletes the accounts it created.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isMissingTable } from "@/lib/db/prisma-errors";
import { prismaWantedItemStore } from "@/lib/collection/wanted/prisma-wanted-item-store";
import { aWish } from "@/lib/collection/wanted/testing/wanted-item-store-contract";
import { prismaGiftItems } from "./prisma-gift-items";
import { prismaGiftSettingsStore } from "./prisma-gift-settings-store";
import { GIFT_ITEMS_CASES } from "./testing/gift-items-contract";
import { GIFT_SETTINGS_STORE_CASES } from "./testing/gift-settings-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL ?? "";

describe.skipIf(databaseUrl === "")("the gift page in PostgreSQL", () => {
  let client: PrismaClient;
  const seeded: string[] = [];
  const seedAccount = async () => {
    const { id } = await client.user.create({
      data: { email: `${randomUUID()}@gift-contract.test` },
    });
    seeded.push(id);
    return id;
  };

  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl });
  });
  afterAll(async () => {
    await client.user.deleteMany({ where: { id: { in: seeded } } });
    await client.$disconnect();
  });

  it.each(GIFT_SETTINGS_STORE_CASES)("settings: $name", ({ run }) =>
    run({ store: prismaGiftSettingsStore(client), seedAccount })
  );

  it.each(GIFT_ITEMS_CASES)("items: $name", ({ run }) =>
    run({
      gifts: prismaGiftItems(client),
      store: prismaWantedItemStore(client),
      seedAccount,
    })
  );

  it("still gives an item whose priority only a later version of the site knows", async () => {
    const ana = await seedAccount();
    await prismaWantedItemStore(client).addAll(ana, [aWish("A")]);
    await client.wantedItem.updateMany({
      where: { userId: ana },
      data: { priority: "urgent" },
    });
    const gifts = prismaGiftItems(client);
    expect(await gifts.counts(ana)).toEqual({ high: 0, normal: 1, low: 0 });
    expect(
      await gifts.read(ana, { priority: "normal", skip: 0, take: 1 })
    ).toMatchObject([{ cardName: "A", priority: "normal" }]);
  });

  it("leaves the wanted list and the accounts whole before the migration, and says that the table is missing", async () => {
    const undo = new Error("undo");
    const run = client.$transaction(async (tx) => {
      // It came later and points at the table, which PostgreSQL then refuses to drop.
      await tx.$executeRaw`DROP TABLE "GiftReservation"`;
      await tx.$executeRaw`DROP TABLE "WishlistSettings"`;
      const { id } = await tx.user.create({
        data: { email: `${randomUUID()}@gift-contract.test` },
      });
      expect(await tx.user.findUnique({ where: { id } })).not.toBeNull();
      expect(await tx.wantedItem.count({ where: { userId: id } })).toBe(0);
      await tx.user.delete({ where: { id } });
      const refusal = await tx.wishlistSettings
        .count()
        .catch((error: unknown) => error);
      expect(isMissingTable(refusal)).toBe(true);
      throw undo;
    });
    await expect(run).rejects.toBe(undo);
  });
});
