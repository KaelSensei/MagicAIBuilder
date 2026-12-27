// @vitest-environment node
/**
 * Runs the change set contract against the Prisma adapter on a real PostgreSQL, where the row lock,
 * the rollback and the foreign keys do their work.
 *
 * Opt-in, as every `*.prisma.test.ts`: it runs only when `CONTRACT_TEST_DATABASE_URL` names a
 * throwaway database with every migration applied. It never reads `DATABASE_URL`, and deletes the
 * decks it created.
 *
 * ```sh
 * CONTRACT_TEST_DATABASE_URL=postgresql://… npx vitest run src/lib/deck/change-set/prisma-change-set-store.prisma.test.ts
 * ```
 */
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { prismaChangeSetStore } from "./prisma-change-set-store";
import { planRevert } from "./revert-plan";
import {
  describeChangeSetStoreContract,
  type SeedRow,
} from "./testing/change-set-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

describe.skipIf(databaseUrl === undefined)(
  "Prisma change set store on PostgreSQL",
  () => {
    let client: PrismaClient;
    const seeded: string[] = [];

    beforeAll(async () => {
      client = new PrismaClient({ datasourceUrl: databaseUrl });
      await client.$connect();
      // Opens the pool, so that the racing requests of the contract really race.
      await Promise.all(
        [1, 2, 3, 4, 5].map(() => client.$executeRaw`SELECT pg_sleep(0.05)`)
      );
    });

    afterAll(async () => {
      await client.deck.deleteMany({ where: { id: { in: seeded } } });
      await client.$disconnect();
    });

    async function seed(cards: readonly SeedRow[]) {
      const { id: deckId } = await client.deck.create({
        data: {
          name: "Change set contract",
          version: 7,
          cards: {
            create: cards.map((card) => ({
              ...card,
              colorIdentity: [...card.colorIdentity],
            })),
          },
        },
      });
      seeded.push(deckId);
      return {
        store: prismaChangeSetStore(client),
        deckId,
        snapshots: () =>
          client.deckSnapshot.findMany({
            where: { deckId },
            orderBy: { createdAt: "asc" },
          }),
      };
    }

    describeChangeSetStoreContract(seed);

    async function appliedOpt() {
      const { store, deckId } = await seed([]);
      const result = await store.apply({
        deckId,
        kind: "completion",
        reviewedVersion: 7,
        inputsHash: "hash-1",
        ruleVersion: 5,
        snapshotName: "Before completion",
        edit: {
          removeCardIds: [],
          quantityChanges: [],
          addCards: [newDeckCard("Opt")],
        },
      });
      if (result.kind !== "applied") throw new Error("Not applied");
      return { store, deckId, changeSet: result.changeSet };
    }

    it("still reverts once the player deleted the snapshot from the History", async () => {
      const { store, deckId, changeSet } = await appliedOpt();
      await client.deckSnapshot.deleteMany({ where: { deckId } });

      const record = await store.newestApplied(deckId);
      expect(record).toEqual({ ...changeSet, beforeSnapshot: null });
      const deck = await store.readDeck(deckId);
      if (record === null || deck === null) throw new Error("Gone");
      await store.revert({
        deckId,
        changeSetId: record.id,
        expectedVersion: deck.version,
        plan: planRevert(record, deck),
      });

      expect((await store.readDeck(deckId))?.cards).toEqual([]);
    });

    it("goes with its player's account", async () => {
      const { deckId } = await appliedOpt();
      const { id: userId } = await client.user.create({
        data: {
          email: `${deckId}@change-set-contract.test`,
          decks: { connect: { id: deckId } },
        },
      });

      await client.user.delete({ where: { id: userId } });

      expect(await client.deckChangeSetApply.count({ where: { deckId } })).toBe(
        0
      );
    });
  }
);
