// @vitest-environment node
/**
 * Who reads which build, on a real PostgreSQL, where the filters do their work (I-55 9.1 to 9.4),
 * and what the reads and the fork answer before the migration is applied.
 *
 * Opt-in, as every `*.prisma.test.ts`: it runs only when `CONTRACT_TEST_DATABASE_URL` names a
 * throwaway database with every migration applied. It deletes the accounts it created. The column
 * is dropped inside a transaction that is rolled back.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { buildCardOf, changesBetween } from "./build-rows";
import { mainFingerprint } from "./main-fingerprint";
import { prismaDeckBuildStore } from "./prisma-deck-build-store";
import {
  findForkedBuild,
  findShownBuild,
  findShownBuilds,
  type DeckReader,
} from "./prisma-shown-builds";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;
const NOTE = "I trade this one";
const MAIN = [
  newDeckCard("Forest", { quantity: 6 }),
  { ...newDeckCard("Rhystic Study"), notes: NOTE },
];
const WANTED = [
  newDeckCard("Forest", { quantity: 4 }),
  newDeckCard("Mystic Remora"),
];

describe.skipIf(databaseUrl === undefined)("the builds others may read", () => {
  let client: PrismaClient;
  let userId: string;
  let deckId: string;
  let token: string;
  let buildId: string;
  let readers: Record<DeckReader["kind"], DeckReader>;
  const accounts: string[] = [];

  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl });
  });
  afterAll(async () => {
    await client.user.deleteMany({ where: { id: { in: accounts } } });
    await client.$disconnect();
  });

  beforeEach(async () => {
    token = randomUUID();
    const user = await client.user.create({
      data: {
        email: `${randomUUID()}@shown-builds.test`,
        decks: {
          create: {
            name: "Atraxa counters",
            isPublic: true,
            shareEnabled: true,
            shareToken: token,
            cards: {
              create: MAIN.map((card) => ({
                ...card,
                colorIdentity: [...card.colorIdentity],
              })),
            },
          },
        },
      },
      select: { id: true, decks: { select: { id: true } } },
    });
    userId = user.id;
    accounts.push(userId);
    [{ id: deckId }] = user.decks;
    const store = prismaDeckBuildStore(client);
    const ids = [];
    for (const name of ["Secret plan", "Table B2"]) {
      const created = await store.create(
        { userId, deckId },
        {
          details: {
            name,
            description: "For the shop",
            targetBracket: 2,
            manualBracket: 1,
          },
          changes: changesBetween(
            MAIN.map(buildCardOf),
            WANTED.map(buildCardOf)
          ),
          mainFingerprint: mainFingerprint(MAIN),
        }
      );
      if (created.kind !== "created") throw new Error(created.kind);
      ids.push(created.summary.id);
    }
    [, buildId] = ids;
    await store.edit({ userId, deckId, buildId }, { visibility: "withDeck" });
    readers = {
      visitor: { kind: "visitor", deckId },
      owner: { kind: "owner", deckId, userId },
      link: { kind: "link", token },
    };
  });

  const setDeck = (data: Prisma.DeckUpdateInput) =>
    client.deck.update({ where: { id: deckId }, data });
  /** Which readers are told of the build, by either read. */
  const whoReads = async () => {
    const told: string[] = [];
    for (const reader of Object.values(readers)) {
      const choices = await findShownBuilds(client, reader);
      const build = await findShownBuild(client, reader, "table-b2");
      expect(build !== null, reader.kind).toBe(choices.length > 0);
      if (build) told.push(reader.kind);
    }
    return told;
  };

  it.each(["visitor", "owner", "link"] as const)(
    "are, to the %s, the one shown, and its cards",
    async (kind) => {
      expect(await findShownBuilds(client, readers[kind])).toEqual([
        { slug: "table-b2", name: "Table B2" },
      ]);
      const build = await findShownBuild(client, readers[kind], "table-b2");
      expect(build?.head.description).toBe("For the shop");
      expect(
        build?.cards.map(({ name, quantity }) => [name, quantity]).toSorted()
      ).toEqual([
        ["Forest", 4],
        ["Mystic Remora", 1],
      ]);
      expect(JSON.stringify(build)).not.toMatch(
        new RegExp(`${NOTE}|Secret|manual|assembled`)
      );
    }
  );

  it("are not the private one, whose address answers as one nobody gave", async () => {
    for (const reader of Object.values(readers)) {
      expect(await findShownBuild(client, reader, "secret-plan")).toBeNull();
      expect(await findShownBuild(client, reader, "no-such")).toBeNull();
    }
  });

  it("follow the deck: public, by its link, or hidden by a moderator", async () => {
    expect(await whoReads()).toEqual(["visitor", "owner", "link"]);
    await setDeck({ isPublic: false });
    expect(await whoReads()).toEqual(["owner", "link"]);
    await setDeck({ isPublic: true, shareEnabled: false });
    expect(await whoReads()).toEqual(["visitor", "owner"]);
    await setDeck({ shareEnabled: true, moderationState: "hidden" });
    expect(await whoReads()).toEqual(["owner"]);
  });

  it("are gone as soon as the owner hides or deletes them", async () => {
    const store = prismaDeckBuildStore(client);
    await store.edit({ userId, deckId, buildId }, { visibility: "private" });
    expect(await whoReads()).toEqual([]);
    await store.edit({ userId, deckId, buildId }, { visibility: "withDeck" });
    await store.remove({ userId, deckId, buildId });
    expect(await whoReads()).toEqual([]);
  });

  it("are not told to somebody who says they own the deck", async () => {
    const liar: DeckReader = { kind: "owner", deckId, userId: "player-2" };
    expect(await findShownBuilds(client, liar)).toEqual([]);
    expect(await findShownBuild(client, liar, "table-b2")).toBeNull();
  });

  it("are credited by a fork while shown to visitors, and stop with the build", async () => {
    const { id: forkId } = await client.deck.create({
      data: {
        userId,
        name: "A fork",
        forkedFromDeckId: deckId,
        forkedBuild: { create: { buildId } },
      },
      select: { id: true },
    });
    const credited = () => findForkedBuild(client, forkId, deckId);
    const store = prismaDeckBuildStore(client);
    expect(await credited()).toEqual({ slug: "table-b2", name: "Table B2" });

    await store.edit({ userId, deckId, buildId }, { visibility: "private" });
    expect(await credited()).toBeNull();
    await store.edit({ userId, deckId, buildId }, { visibility: "withDeck" });
    await setDeck({ isPublic: false });
    expect(await credited()).toBeNull();
    await setDeck({ isPublic: true });
    expect(await credited()).not.toBeNull();

    await store.remove({ userId, deckId, buildId });
    expect(await credited()).toBeNull();
    expect(await client.deck.count({ where: { id: forkId } })).toBe(1);
  });

  describe("before the migration", () => {
    /** Runs one statement on the schema of before, and undoes everything. */
    const before = async <Answer>(
      run: (tx: Prisma.TransactionClient) => Promise<Answer>
    ): Promise<Answer | undefined> => {
      const undo = new Error("undo");
      let answer: Answer | undefined;
      await client
        .$transaction(async (tx) => {
          await tx.$executeRaw`ALTER TABLE "DeckBuild" DROP COLUMN "visibility"`;
          await tx.$executeRaw`DROP TABLE "DeckForkBuild"`;
          answer = await run(tx);
          throw undo;
        })
        .catch((error: unknown) => {
          if (error !== undo) throw error;
        });
      return answer;
    };

    it("no build is shown, and nothing fails", async () => {
      expect(await before((tx) => findShownBuilds(tx, readers.owner))).toEqual(
        []
      );
      expect(
        await before((tx) => findShownBuild(tx, readers.owner, "table-b2"))
      ).toBeNull();
      expect(
        await before((tx) => findForkedBuild(tx, "any-fork", deckId))
      ).toBeNull();
    });

    it("a build is still created", async () => {
      const made = await before((tx) =>
        tx.deckBuild.create({
          data: { deckId, slug: "budget", name: "Budget", position: 9 },
          select: { name: true },
        })
      );
      expect(made).toEqual({ name: "Budget" });
    });
  });
});
