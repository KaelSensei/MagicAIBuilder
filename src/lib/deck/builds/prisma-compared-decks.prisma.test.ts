// @vitest-environment node
/**
 * Runs the contract of the compared decks against the Prisma adapter on a real PostgreSQL.
 *
 * Opt-in, as every `*.prisma.test.ts`: it runs only when `CONTRACT_TEST_DATABASE_URL` names a
 * throwaway database with every migration applied, and deletes the accounts it created.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe } from "vitest";
import { prismaComparedDecks } from "./prisma-compared-decks";
import {
  describeComparedDecksContract,
  type SeededDeck,
} from "./testing/compared-decks-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

describe.skipIf(databaseUrl === undefined)(
  "Prisma compared decks on PostgreSQL",
  () => {
    let client: PrismaClient;
    const accounts: string[] = [];

    beforeAll(async () => {
      client = new PrismaClient({ datasourceUrl: databaseUrl });
      await client.$connect();
    });

    afterAll(async () => {
      await client.user.deleteMany({ where: { id: { in: accounts } } });
      await client.$disconnect();
    });

    async function seedPlayer(decks: readonly SeededDeck[]) {
      const { id: userId } = await client.user.create({
        data: { email: `${randomUUID()}@compared-decks-contract.test` },
        select: { id: true },
      });
      accounts.push(userId);
      const deckIds: string[] = [];
      // The first deck is the last edited: each is dated a day before the one before it.
      for (const [index, { cards, ...deck }] of decks.entries()) {
        const { id } = await client.deck.create({
          data: {
            ...deck,
            userId,
            updatedAt: new Date(Date.UTC(2026, 11, 20 - index)),
            cards: {
              create: cards.map((card) => ({
                ...card,
                colorIdentity: [...card.colorIdentity],
              })),
            },
          },
          select: { id: true },
        });
        deckIds.push(id);
      }
      return { userId, deckIds };
    }

    describeComparedDecksContract(async (decks, others) => ({
      decks: prismaComparedDecks(client),
      ...(await seedPlayer(decks)),
      otherPlayer: await seedPlayer(others),
    }));
  }
);
