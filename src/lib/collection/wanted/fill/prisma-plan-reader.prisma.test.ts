// @vitest-environment node
/**
 * Runs the plan reader contract against the Prisma adapter on a real PostgreSQL, where the owner
 * filters are.
 *
 * Opt-in: it runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every
 * migration applied, and never reads `DATABASE_URL`. It deletes the accounts it created, and their
 * decks and cards with them.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, it } from "vitest";
import { prismaPlanReader } from "./prisma-plan-reader";
import {
  PLAN_READER_CASES,
  type PlanReaderHarness,
} from "./testing/plan-reader-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL ?? "";

describe.skipIf(databaseUrl === "")("Prisma plan reader", () => {
  let client: PrismaClient;
  let harness: PlanReaderHarness;
  const seeded: string[] = [];

  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl });
    harness = {
      reader: prismaPlanReader(client),
      seedPlayer: async () => {
        const email = `${randomUUID()}@plan-reader-contract.test`;
        const { id } = await client.user.create({ data: { email } });
        seeded.push(id);
        return id;
      },
      seedDeck: async ({ ownerId, name, cards, choices = {} }) => {
        const { id } = await client.deck.create({
          data: {
            name,
            userId: ownerId,
            cards: {
              create: Object.entries(cards).map(([scryfallId, quantity]) => ({
                scryfallId,
                quantity,
                name: scryfallId,
                typeLine: "Artifact",
                colorIdentity: [],
              })),
            },
          },
        });
        await client.acquisitionIntent.createMany({
          data: Object.entries(choices).map(([scryfallId, mode]) => ({
            userId: ownerId,
            deckId: id,
            scryfallId,
            mode,
          })),
        });
        return id;
      },
      seedOwned: async (userId, scryfallId, quantity) => {
        await client.collectionCard.create({
          data: { userId, scryfallId, quantity, name: scryfallId },
        });
      },
    };
  });
  afterAll(async () => {
    await client.user.deleteMany({ where: { id: { in: seeded } } });
    await client.$disconnect();
  });

  it.each(PLAN_READER_CASES)("$name", ({ run }) => run(harness));
});
