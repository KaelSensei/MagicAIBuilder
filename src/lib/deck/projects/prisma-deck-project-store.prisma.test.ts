// @vitest-environment node
/**
 * Runs the deck project store contract against the Prisma adapter on a real PostgreSQL, where the
 * foreign keys and the locks settle what is deleted or sent at once.
 *
 * Opt-in: it runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every
 * migration applied, and never reads `DATABASE_URL`. It deletes the accounts it created.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isMissingTable } from "@/lib/db/prisma-errors";
import { prismaDeckProjectStore } from "./prisma-deck-project-store";
import {
  DECK_PROJECT_STORE_CASES,
  type DeckProjectStoreHarness,
} from "./testing/deck-project-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL ?? "";

const anEmail = () => `${randomUUID()}@deck-project-contract.test`;

describe.skipIf(databaseUrl === "")("Prisma deck project store", () => {
  let client: PrismaClient;
  let harness: DeckProjectStoreHarness;
  const seeded: string[] = [];

  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl });
    harness = {
      store: prismaDeckProjectStore(client),
      seedAccount: async () => {
        const user = await client.user.create({ data: { email: anEmail() } });
        seeded.push(user.id);
        return user.id;
      },
      deleteAccount: async (id) => {
        await client.user.delete({ where: { id } });
      },
      seedDeck: async (userId) => {
        const deck = await client.deck.create({
          data: { userId, name: "Skies" },
        });
        return deck.id;
      },
      deleteDeck: async (id) => {
        await client.deck.delete({ where: { id } });
      },
    };
  });
  afterAll(async () => {
    await client.user.deleteMany({ where: { id: { in: seeded } } });
    await client.$disconnect();
  });

  it.each(DECK_PROJECT_STORE_CASES)("$name", ({ run }) => run(harness));

  it("changes no deck, whatever is decided and deleted in a project", async () => {
    const { store, seedAccount, seedDeck } = harness;
    const ana = await seedAccount();
    const deckId = await seedDeck(ana);
    const before = await client.deck.findUnique({ where: { id: deckId } });
    const id = await store.create(ana, { name: "Pairs", template: "pairs10" });
    if (id === null) throw new Error("the project was refused");

    await store.decide(
      ana,
      { projectId: id, key: "WU" },
      { kind: "pin", deckId }
    );
    await store.decide(
      ana,
      { projectId: id, key: "WU" },
      { kind: "skip", skipped: true }
    );
    await store.remove(ana, id);

    expect(await client.deck.findUnique({ where: { id: deckId } })).toEqual(
      before
    );
    expect(await client.projectSlot.count({ where: { projectId: id } })).toBe(
      0
    );
  });

  it("leaves accounts and decks whole before the migration, and says that the table is missing", async () => {
    const undo = new Error("undo");
    const run = client.$transaction(async (tx) => {
      await tx.$executeRaw`DROP TABLE "ProjectSlot"`;
      await tx.$executeRaw`DROP TABLE "DeckProject"`;
      const { id } = await tx.user.create({
        data: { email: anEmail(), decks: { create: { name: "Skies" } } },
      });
      await tx.deck.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
      const refusal = await tx.deckProject
        .count()
        .catch((error: unknown) => error);
      expect(isMissingTable(refusal)).toBe(true);
      throw undo;
    });
    await expect(run).rejects.toBe(undo);
  });
});
