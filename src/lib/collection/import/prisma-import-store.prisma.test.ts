// @vitest-environment node
/**
 * Runs the import store contract against the Prisma adapter on a real
 * PostgreSQL, where the isolation level and the unique index do their work.
 *
 * Opt-in, as `prisma-commitment-rows.prisma.test.ts`: it runs only when
 * `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every migration
 * applied, and never reads `DATABASE_URL`. It deletes the users it created, and
 * their rows with them (`onDelete: Cascade`).
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyImport } from "./apply-import";
import { prismaImportStore } from "./prisma-import-store";
import { aNewCard, IMPORT_STORE_CONTRACT_CASES, type ImportStoreHarness } from "./testing/import-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

/** @returns a harness on `client` that records every user it seeds in `seededUsers` */
function prismaHarness(client: PrismaClient, seededUsers: string[]): ImportStoreHarness {
  return {
    store: prismaImportStore(client),
    seedPlayer: async () => {
      const user = await client.user.create({ data: { email: `${randomUUID()}@import-store-contract.test` } });
      seededUsers.push(user.id);
      return user.id;
    },
    seedCard: async (userId, card) => {
      await client.collectionCard.create({ data: { ...card, userId } });
    },
    setCountElsewhere: async (userId, { scryfallId, foil, quantity }) => {
      await client.collectionCard.update({ where: { scryfallId_foil_userId: { scryfallId, foil, userId } }, data: { quantity } });
    },
  };
}

describe.skipIf(!databaseUrl)("Prisma import store, contract", () => {
  const client = new PrismaClient({ datasourceUrl: databaseUrl });
  const seededUsers: string[] = [];

  beforeAll(() => client.$connect());
  afterAll(async () => {
    await client.user.deleteMany({ where: { id: { in: seededUsers } } });
    await client.$disconnect();
  });

  it.each(IMPORT_STORE_CONTRACT_CASES.map(({ name, run }) => ({ name, run })))("$name", async ({ run }) => {
    await run(prismaHarness(client, seededUsers));
  });

  it("stores 20,000 new cards, then 20,000 new counts, each in one transaction", async () => {
    const harness = prismaHarness(client, seededUsers);
    const userId = await harness.seedPlayer();
    const cards = Array.from({ length: 20_000 }, () => aNewCard({ scryfallId: randomUUID(), quantity: 1 }));

    const startedAt = performance.now();
    const created = await applyImport({ store: harness.store, userId, changes: { create: cards, update: [] } });
    const createdAt = performance.now();
    const update = cards.map(({ scryfallId, foil }, index) => ({ scryfallId, foil, from: 1, to: 2 + (index % 4) }));
    const changed = await applyImport({ store: harness.store, userId, changes: { create: [], update } });
    console.info(`created in ${Math.round(createdAt - startedAt)} ms, changed in ${Math.round(performance.now() - createdAt)} ms`);

    expect(created).toMatchObject({ status: "saved", created: 20_000 });
    expect(changed).toMatchObject({ status: "saved", changed: 20_000 });
  }, 60_000);
});
