// @vitest-environment node
/**
 * Every aggregate counts a deck once, through its main build (I-55 8.4): community discovery, the
 * sitemap and the player's statistics, for a public deck whose builds have another commander and
 * another bracket.
 *
 * Opt-in, as every `*.prisma.test.ts`: it runs only when `CONTRACT_TEST_DATABASE_URL` names a
 * throwaway database with every migration applied, and deletes the account it created. That nothing
 * else may read a build is held by `build-privacy.test.ts`.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { commanderToSlug } from "@/lib/community/commander-slug";
import { prismaCommanderDeckReader } from "@/lib/community/prisma-commander-deck-reader";
import { prisma } from "@/lib/db/prisma";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { readPlayerStatsReport } from "@/lib/deck/player-stats-read";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { buildCardOf, changesBetween } from "./build-rows";
import { mainFingerprint } from "./main-fingerprint";
import { prismaDeckBuildStore } from "./prisma-deck-build-store";

// Before the imports: the sitemap and the statistics read through the app's own client.
const databaseUrl = vi.hoisted(() => {
  const url = process.env.CONTRACT_TEST_DATABASE_URL;
  if (url) vi.stubEnv("DATABASE_URL", url);
  return url;
});

describe.skipIf(databaseUrl === undefined)("a deck with builds", () => {
  // Names of their own: the database may hold other public decks.
  const run = randomUUID();
  const commander = (name: string) =>
    newDeckCard(`${name} ${run}`, {
      isCommander: true,
      category: "commander",
      typeLine: "Legendary Creature",
    });
  const MAIN_COMMANDER = commander("Atraxa");
  const BUILD_COMMANDER = commander("Krenko");
  const RING = newDeckCard("Sol Ring");
  const MAIN = [MAIN_COMMANDER, RING];
  const rowOf = (card: NewDeckCard) => ({
    ...card,
    colorIdentity: [...card.colorIdentity],
  });

  let userId: string;
  let deckId: string;

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        email: `${run}@builds-in-aggregates.test`,
        decks: {
          create: {
            name: "Counted once",
            isPublic: true,
            commanderName: MAIN_COMMANDER.name,
            targetBracket: 4,
            cards: { create: MAIN.map(rowOf) },
          },
        },
      },
      select: { id: true, decks: { select: { id: true } } },
    });
    userId = user.id;
    [{ id: deckId }] = user.decks;
    const store = prismaDeckBuildStore(prisma);
    const stored = await store.readMain({ userId, deckId });
    for (const name of ["Goblins", "Paper"]) {
      const created = await store.create(
        { userId, deckId },
        {
          details: {
            name,
            description: null,
            targetBracket: 2,
            manualBracket: 2,
          },
          changes: changesBetween(MAIN.map(buildCardOf), [
            buildCardOf(BUILD_COMMANDER),
          ]),
          mainFingerprint: mainFingerprint(stored?.cards ?? []),
        }
      );
      if (created.kind !== "created") throw new Error(created.kind);
      await store.edit(
        { userId, deckId, buildId: created.summary.id },
        { assembledSeparately: true }
      );
    }
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
    vi.unstubAllEnvs();
  });

  it("is listed once in discovery, under the main build's commander and not its builds'", async () => {
    const { listPublicDecksByCommanderSlug } =
      prismaCommanderDeckReader(prisma);
    const of = async ({ name }: NewDeckCard) =>
      (await listPublicDecksByCommanderSlug(commanderToSlug(name))).map(
        ({ id, cardCount }) => ({ id, cardCount })
      );

    expect(await of(MAIN_COMMANDER)).toEqual([{ id: deckId, cardCount: 2 }]);
    expect(await of(BUILD_COMMANDER)).toEqual([]);
  });

  it("is in the sitemap once, with one commander page", async () => {
    const urls = (await sitemap()).map(({ url }) => url);
    const naming = (part: string) => urls.filter((url) => url.includes(part));

    expect(naming(deckId)).toHaveLength(1);
    expect(naming(commanderToSlug(MAIN_COMMANDER.name))).toHaveLength(1);
    expect(naming(commanderToSlug(BUILD_COMMANDER.name))).toEqual([]);
  });

  it("is one deck in its player's statistics", async () => {
    const read = await readPlayerStatsReport({
      userId,
      scope: "all",
      year: null,
      now: new Date(),
    });
    if (read.kind !== "found" || read.report.year !== null) {
      throw new Error(read.kind);
    }

    const { countedDeckIds, commanders } = read.report.stats;
    expect(countedDeckIds).toEqual([deckId]);
    expect(commanders.map(({ names }) => names)).toEqual([
      [MAIN_COMMANDER.name],
    ]);
  });
});
