// @vitest-environment node
/**
 * The runs of a build and of the main build on a real PostgreSQL, where the mark of a build is read
 * out of the stored JSON and NULL is neither in a list nor outside it (I-55 7.6).
 *
 * Opt-in, as every `*.prisma.test.ts`: it runs only when `CONTRACT_TEST_DATABASE_URL` names a
 * throwaway database with every migration applied. It never reads `DATABASE_URL`, and deletes the
 * accounts it created.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { playedBuildList } from "@/lib/deck/builds/played-build-list";
import { buildCardOf, changesBetween } from "@/lib/deck/builds/build-rows";
import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import { prismaDeckBuildStore } from "@/lib/deck/builds/prisma-deck-build-store";
import {
  prismaDeckVersionStore,
  prismaSnapshotStore,
} from "@/lib/deck/prisma-snapshot-store";
import {
  snapshotOfBuild,
  snapshotOfSavedDeck,
} from "@/lib/deck/snapshot-of-saved-deck";
import { makeSnapshotUseCases } from "@/lib/deck/snapshot-use-cases";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { DECK_VERSION_STORE_CONTRACT_CASES } from "@/lib/deck/testing/snapshot-store-contract";
import { readRecordedRuns } from "./recorded-runs";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;
const NOW = new Date("2026-12-28T10:00:00Z");
const FOREST = newDeckCard("Forest", { quantity: 6 });
const RING = newDeckCard("Sol Ring");

describe.skipIf(databaseUrl === undefined)(
  "recorded runs on PostgreSQL",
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

    /** A player's deck of six Forests, with a build that plays a Sol Ring too. */
    async function seed() {
      const { id: userId, decks } = await client.user.create({
        data: {
          email: `${randomUUID()}@recorded-runs.test`,
          decks: {
            create: {
              name: "Runs",
              cards: { create: { ...FOREST, colorIdentity: [] } },
            },
          },
        },
        select: { id: true, decks: { select: { id: true } } },
      });
      accounts.push(userId);
      const deck = { userId, deckId: decks[0].id };
      const store = prismaDeckBuildStore(client);
      const main = await store.readMain(deck);
      const created = await store.create(deck, {
        details: {
          name: "Table B2",
          description: null,
          targetBracket: null,
          manualBracket: null,
        },
        changes: changesBetween(
          [buildCardOf(FOREST)],
          [buildCardOf(FOREST), buildCardOf(RING)]
        ),
        mainFingerprint: mainFingerprint(main?.cards ?? []),
      });
      if (created.kind !== "created") throw new Error(created.kind);
      const build = { ...deck, buildId: created.summary.id };
      const record = (snapshotId: string | null) =>
        client.playtestSession.create({
          data: { ...deck, snapshotId, result: "win", turns: 8 },
        });
      const recordMain = () =>
        client.$transaction(async (tx) => {
          const versions = prismaDeckVersionStore(tx);
          const played = { id: deck.deckId, commanderId: null };
          const id = await snapshotOfSavedDeck(versions, played, NOW);
          await tx.playtestSession.create({
            data: { ...deck, snapshotId: id, result: "loss", turns: 5 },
          });
          return id;
        });
      const recordBuild = async () => {
        const played = await playedBuildList(build, store);
        if (!played) throw new Error("No build");
        const id = await client.$transaction((tx) =>
          snapshotOfBuild(prismaDeckVersionStore(tx), played, NOW)
        );
        await record(id);
        return id;
      };
      return { deck, build, store, record, recordMain, recordBuild };
    }

    it("reads the main build's, with those of no version, apart from the build's", async () => {
      const { deck, build, record, recordMain, recordBuild } = await seed();
      await recordMain();
      await record(null);
      const version = await recordBuild();
      expect(await recordBuild()).toBe(version);

      const main = await readRecordedRuns(client, deck);
      expect(main.summary.total).toBe(2);
      expect(main.builds).toEqual([
        { id: build.buildId, name: "Table B2", games: 2, isDeleted: false },
      ]);
      const table = await readRecordedRuns(client, build);
      expect(table.summary.total).toBe(2);
      expect(table.sessions.map(({ snapshotId }) => snapshotId)).toEqual([
        version,
        version,
      ]);
    });

    it("answers nothing of another player's", async () => {
      const { build, recordBuild } = await seed();
      await recordBuild();
      const { deck: other } = await seed();

      const { userId } = other;
      expect(
        (await readRecordedRuns(client, { ...build, userId })).sessions
      ).toEqual([]);
    });

    it("keeps the runs apart once the version and the build are deleted", async () => {
      const { deck, build, store, recordMain, recordBuild } = await seed();
      await recordMain();
      const snapshotId = await recordBuild();
      const versions = makeSnapshotUseCases(prismaSnapshotStore(client));

      await versions.deleteSnapshot({ deckId: deck.deckId, snapshotId });
      await store.remove(build);

      expect(await versions.listSnapshots(deck.deckId)).toHaveLength(1);
      const { summary, builds } = await readRecordedRuns(client, deck);
      expect(summary.total).toBe(1);
      expect(builds).toEqual([
        { id: build.buildId, name: "Table B2", games: 1, isDeleted: true },
      ]);
    });

    it("keeps the versions of each list apart, as the port asks", async () => {
      const contract = DECK_VERSION_STORE_CONTRACT_CASES.find(({ name }) =>
        name.startsWith("lists the main build's")
      );
      if (!contract) throw new Error("The contract lost its case");
      const { deck } = await seed();

      await contract.run({
        deckId: deck.deckId,
        snapshots: prismaSnapshotStore(client),
        versions: prismaDeckVersionStore(client),
      });
      expect.hasAssertions();
    });
  }
);
