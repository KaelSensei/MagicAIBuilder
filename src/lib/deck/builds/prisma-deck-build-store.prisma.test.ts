// @vitest-environment node
/**
 * Runs the deck build contract against the Prisma adapter on a real PostgreSQL, where the row lock,
 * the rollback and the foreign keys do their work, and checks what the rest of the site does to a
 * deck's builds.
 *
 * Opt-in, as every `*.prisma.test.ts`: it runs only when `CONTRACT_TEST_DATABASE_URL` names a
 * throwaway database with every migration applied. It never reads `DATABASE_URL`, and deletes the
 * accounts it created.
 *
 * ```sh
 * CONTRACT_TEST_DATABASE_URL=postgresql://… npx vitest run src/lib/deck/builds/prisma-deck-build-store.prisma.test.ts
 * ```
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { prismaDeckRepository } from "@/lib/deck/deck-repository";
import { prismaSnapshotStore } from "@/lib/deck/prisma-snapshot-store";
import { restoredDeck } from "@/lib/deck/snapshot-restore";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { PAIRING_TYPES } from "@/lib/deck/types";
import { buildCardOf, changesBetween } from "./build-rows";
import { readDeckBuild } from "./deck-build-use-cases";
import { mainFingerprint } from "./main-fingerprint";
import { prismaDeckBuildStore } from "./prisma-deck-build-store";
import {
  describeDeckBuildStoreContract,
  MAIN,
} from "./testing/deck-build-store-contract";

const pairingTypes = z.enum(PAIRING_TYPES);
const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

describe.skipIf(databaseUrl === undefined)(
  "Prisma deck build store on PostgreSQL",
  () => {
    let client: PrismaClient;
    const accounts: string[] = [];

    beforeAll(async () => {
      client = new PrismaClient({ datasourceUrl: databaseUrl });
      await client.$connect();
      // Opens the pool, so that the racing requests of the contract really race.
      await Promise.all(
        [1, 2, 3, 4, 5].map(() => client.$executeRaw`SELECT pg_sleep(0.05)`)
      );
    });

    afterAll(async () => {
      await client.user.deleteMany({ where: { id: { in: accounts } } });
      await client.$disconnect();
    });

    const rowOf = (card: NewDeckCard) => ({
      ...card,
      colorIdentity: [...card.colorIdentity],
    });

    async function seed(cards: readonly NewDeckCard[]) {
      const { id: userId, decks } = await client.user.create({
        data: {
          email: `${randomUUID()}@deck-build-contract.test`,
          decks: {
            create: { name: "Contract", cards: { create: cards.map(rowOf) } },
          },
        },
        select: { id: true, decks: { select: { id: true } } },
      });
      accounts.push(userId);
      const deckId = decks[0].id;
      return {
        store: prismaDeckBuildStore(client),
        deck: { userId, deckId },
        setCards: async (rows: readonly NewDeckCard[]) => {
          await client.deck.update({
            where: { id: deckId },
            data: { cards: { deleteMany: {}, create: rows.map(rowOf) } },
          });
        },
        readDeck: async () => {
          const { pairingType, ...record } =
            await client.deck.findUniqueOrThrow({
              where: { id: deckId },
              select: {
                commanderId: true,
                commanderName: true,
                partnerId: true,
                companionId: true,
                pairingType: true,
                version: true,
              },
            });
          return { ...record, pairingType: pairingTypes.parse(pairingType) };
        },
        addSnapshot: async (rows: readonly NewDeckCard[]) => {
          const { id } = await client.deckSnapshot.create({
            data: {
              deckId,
              name: "Before",
              cardCount: rows.length,
              cardList: rows.map(rowOf),
            },
          });
          return id;
        },
      };
    }

    describeDeckBuildStoreContract(seed);

    /** A deck with one build, which plays Mystic Remora in place of Rhystic Study. */
    async function withBuild() {
      const { store, deck } = await seed(MAIN);
      const main = MAIN.map(buildCardOf);
      const result = await store.create(deck, {
        details: {
          name: "Table B2",
          description: null,
          targetBracket: 2,
          manualBracket: null,
        },
        changes: changesBetween(main, [
          ...main.slice(0, 2),
          buildCardOf(newDeckCard("Mystic Remora")),
        ]),
        mainFingerprint: mainFingerprint(MAIN),
      });
      if (result.kind !== "created") throw new Error(result.kind);
      return { store, deck, build: { ...deck, buildId: result.summary.id } };
    }

    const changeRows = (buildId: string) =>
      client.deckBuildChange.count({ where: { buildId } });

    it("stores nothing of a build whose changes cannot be stored", async () => {
      const { store, deck } = await seed(MAIN);
      const [change] = changesBetween([], MAIN.map(buildCardOf));

      // Two changes of one line: the second breaks the unique index.
      await expect(
        store.create(deck, {
          details: {
            name: "Broken",
            description: null,
            targetBracket: null,
            manualBracket: null,
          },
          changes: [change, change],
          mainFingerprint: mainFingerprint(MAIN),
        })
      ).rejects.toThrow();

      expect(await store.decksWithBuilds(deck.userId, [deck.deckId])).toEqual(
        []
      );
    });

    it("waits for a card write that came first, and then finds its fingerprint stale", async () => {
      const { store, deck } = await seed(MAIN);
      const { deckId } = deck;

      const [, created] = await Promise.all([
        client.$transaction(async (tx) => {
          await tx.deck.update({
            where: { id: deckId },
            data: { version: { increment: 1 } },
          });
          await tx.$executeRaw`SELECT pg_sleep(0.3)`;
          await tx.deckCard.create({
            data: { ...rowOf(newDeckCard("Opt")), deckId },
          });
        }),
        (async () => {
          await client.$executeRaw`SELECT pg_sleep(0.1)`;
          return store.create(deck, {
            details: {
              name: "Late",
              description: null,
              targetBracket: null,
              manualBracket: null,
            },
            changes: [],
            mainFingerprint: mainFingerprint(MAIN),
          });
        })(),
      ]);

      expect(created).toEqual({ kind: "stale" });
    });

    it("keeps the build when the main build is edited, and says which change is held", async () => {
      const { store, deck, build } = await withBuild();
      const study = await client.deckCard.findFirstOrThrow({
        where: { deckId: deck.deckId, name: "Rhystic Study" },
      });

      await prismaDeckRepository(client).editCard(
        { deckId: deck.deckId, expectedVersion: undefined },
        study.id,
        { quantity: 2 }
      );

      const read = await readDeckBuild(build, store);
      expect(read?.changes.map(({ kind, status }) => [kind, status])).toEqual([
        ["remove", "held"],
        ["add", "applied"],
      ]);
    });

    it("keeps the build when a snapshot is restored over the main build", async () => {
      const { store, deck, build } = await withBuild();

      await prismaSnapshotStore(client).restoreDeck(
        deck.deckId,
        restoredDeck(deck.deckId, [...MAIN, newDeckCard("Mystic Remora")])
      );

      const read = await readDeckBuild(build, store);
      expect(read?.changes.map(({ status }) => status)).toEqual([
        "applied",
        "absorbed",
      ]);
      expect(read?.list.lines.map(({ name }) => name)).toEqual([
        "Forest",
        "Mystic Remora",
      ]);
    });

    it("reads as not reviewed once the player deletes the version", async () => {
      const { store, build } = await withBuild();
      const reviewed = await store.markReviewed(build, {
        mainFingerprint: mainFingerprint(MAIN),
        refusal: () => null,
        snapshotName: "Review",
      });
      if (reviewed.kind !== "reviewed") throw new Error(reviewed.kind);

      await client.deckSnapshot.delete({ where: { id: reviewed.snapshotId } });

      expect((await store.find(build))?.reviewedSnapshotId).toBeNull();
    });

    it("goes with its deck", async () => {
      const { deck, build } = await withBuild();

      await client.deck.delete({ where: { id: deck.deckId } });

      expect(
        await client.deckBuild.count({ where: { id: build.buildId } })
      ).toBe(0);
      expect(await changeRows(build.buildId)).toBe(0);
    });

    it("goes with its player's account", async () => {
      const { deck, build } = await withBuild();

      await client.user.delete({ where: { id: deck.userId } });

      expect(
        await client.deckBuild.count({ where: { id: build.buildId } })
      ).toBe(0);
      expect(await changeRows(build.buildId)).toBe(0);
    });
  }
);
