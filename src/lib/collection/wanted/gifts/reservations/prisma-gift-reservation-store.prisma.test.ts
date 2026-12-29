// @vitest-environment node
/**
 * Runs the contract of the gift reservations against the Prisma adapter on a real PostgreSQL, where
 * row locks, and not one thread, decide who takes the last copy.
 *
 * Opt-in: it runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway
 * database with every migration applied, and never reads `DATABASE_URL`. It
 * deletes the accounts it created.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prismaAccountStore } from "@/lib/account-deletion/prisma-account-store";
import { giftRef } from "@/lib/collection/wanted/gifts/gift-ref";
import { prismaGiftSettingsStore } from "@/lib/collection/wanted/gifts/prisma-gift-settings-store";
import { prismaWantedItemStore } from "@/lib/collection/wanted/prisma-wanted-item-store";
import { isMissingColumn, isMissingTable } from "@/lib/db/prisma-errors";
import { makeGiftReservations } from "./gift-reservations";
import { prismaGiftReservationStore } from "./prisma-gift-reservation-store";
import { GIFT_RESERVATION_STORE_CASES } from "./testing/gift-reservation-store-contract";
import {
  aBrowser,
  aReservation,
  reserve,
  shared,
  type GiftReservationStoreHarness,
} from "./testing/gift-reservation-store-kit";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL ?? "";

describe.skipIf(databaseUrl === "")("gift reservations in PostgreSQL", () => {
  let client: PrismaClient;
  let harness: GiftReservationStoreHarness;
  const seeded: string[] = [];

  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl });
    const accounts = prismaAccountStore(client);
    harness = {
      store: prismaGiftReservationStore(client),
      settings: prismaGiftSettingsStore(client),
      items: prismaWantedItemStore(client),
      seedAccount: async () => {
        const { id } = await client.user.create({
          data: { email: `${randomUUID()}@reservation-contract.test` },
        });
        seeded.push(id);
        return id;
      },
      // As the site deletes one, locks included.
      deleteAccount: async (userId) => {
        await accounts.erase(userId);
      },
    };
  });
  afterAll(async () => {
    await client.user.deleteMany({ where: { id: { in: seeded } } });
    await client.$disconnect();
  });

  it.each(GIFT_RESERVATION_STORE_CASES)("$name", ({ run }) => run(harness));

  it("sells the last copies once when several givers ask at the same moment", async () => {
    const { token, ids } = await shared(harness, ["A"]);
    const givers = Array.from({ length: 5 }, aBrowser);
    const reservations = makeGiftReservations({
      ...harness,
      now: () => new Date(),
    });
    const wish = { gift: giftRef(token, ids[0]), copies: 1 };

    const outcomes = await Promise.all(
      givers.map((giver) => reservations.reserve(token, giver, wish))
    );

    // The list asks for two copies.
    expect(outcomes.map(({ kind }) => kind).toSorted()).toEqual([
      "reserved",
      "reserved",
      "taken",
      "taken",
      "taken",
    ]);
  });

  it("lets the owner delete their account while somebody reserves", async () => {
    const { ownerId, token, ids } = await shared(harness, ["A", "B"]);
    const [erased, ...reserved] = await Promise.allSettled([
      harness.deleteAccount(ownerId),
      ...ids.map((id) =>
        harness.store.atList(token, (desk) =>
          desk.add(aReservation(id, aBrowser()))
        )
      ),
    ]);
    expect(erased.status).toBe("fulfilled");
    expect(reserved.map(({ status }) => status)).toEqual([
      "fulfilled",
      "fulfilled",
    ]);
    expect(await harness.store.read(token)).toBeNull();
  });

  it("changes no row of the owner's when somebody reserves", async () => {
    const { ownerId, token, ids } = await shared(harness, ["A"]);
    const rows = () =>
      Promise.all([
        client.wishlistSettings.findUnique({ where: { userId: ownerId } }),
        client.wantedItem.findMany({ where: { userId: ownerId } }),
        client.user.findUnique({ where: { id: ownerId } }),
      ]);
    const before = await rows();
    const giver = aBrowser();
    const id = await reserve(harness.store, token, aReservation(ids[0], giver));
    await harness.store.atReservation(id, giver, (desk) =>
      desk.update(id, { state: "bought" })
    );
    expect(await rows()).toEqual(before);
  });

  it("keeps a word only a later version of the site knows as a reservation that holds", async () => {
    const { token, ids } = await shared(harness, ["A"]);
    const id = await reserve(
      harness.store,
      token,
      aReservation(ids[0], aBrowser())
    );
    await client.giftReservation.update({
      where: { id },
      data: { state: "fulfilled" },
    });
    expect((await harness.store.read(token))?.made).toMatchObject([
      { id, state: "active" },
    ]);
  });

  it("leaves the link, the list and the accounts whole before the migration, and says what is missing", async () => {
    const { ownerId, token } = await shared(harness, ["A"]);
    const undo = new Error("undo");
    const run = client.$transaction(async (tx) => {
      await tx.$executeRaw`DROP TABLE "GiftReservation"`;
      await tx.$executeRaw`
        ALTER TABLE "WishlistSettings"
        DROP COLUMN "reservationRound", DROP COLUMN "reservationsResetAt"`;
      // What `behind` and the wanted list read.
      expect(
        await tx.wishlistSettings.findUnique({
          where: { shareToken: token, giftAudience: "link" },
          select: { userId: true, showPrices: true },
        })
      ).toEqual({ userId: ownerId, showPrices: true });
      const items = await tx.wantedItem.findMany({
        where: { userId: ownerId },
      });
      expect(items).toHaveLength(1);
      await tx.wantedItem.deleteMany({ where: { userId: ownerId } });
      await tx.user.delete({ where: { id: ownerId } });

      const noTable = await tx.giftReservation
        .count()
        .catch((error: unknown) => error);
      expect(isMissingTable(noTable)).toBe(true);
      throw undo;
    });
    await expect(run).rejects.toBe(undo);
  });

  it("says that the column is missing when only the table was made", async () => {
    const undo = new Error("undo");
    const run = client.$transaction(async (tx) => {
      await tx.$executeRaw`
        ALTER TABLE "WishlistSettings" DROP COLUMN "reservationRound"`;
      const noColumn = await tx.wishlistSettings
        .findFirst({ select: { reservationRound: true } })
        .catch((error: unknown) => error);
      expect(isMissingColumn(noColumn)).toBe(true);
      throw undo;
    });
    await expect(run).rejects.toBe(undo);
  });
});
