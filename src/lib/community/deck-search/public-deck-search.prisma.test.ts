// @vitest-environment node
/**
 * The search rows on a real PostgreSQL (I-75 slice 1): the store's shared contract, then the routes
 * and stores that write a deck, each followed by a dry rebuild that must find nothing to change, and
 * what a save sends more than before.
 *
 * Opt-in: it runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every
 * migration applied, and it never reads `DATABASE_URL`. It deletes the rows it created.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ModeratedTarget } from "@/lib/community/moderation/decision-contract";
import { prismaDecisionStore } from "@/lib/community/moderation/prisma-decision-store";
import { queryCounter } from "@/test/query-counter";
import { prismaPublicDeckSearchRebuildSource } from "./prisma-public-deck-search-rebuild";
import {
  prismaPublicDeckSearchStore,
  syncDeckSearchRows,
} from "./prisma-public-deck-search-store";
import type { DeckForSearch } from "./public-deck-search-row";
import { rebuildPublicDeckSearch } from "./rebuild-public-deck-search";
import { deckForSearch } from "./testing/deck-for-search";
import { prismaSearchDecks } from "./testing/prisma-search-decks";
import { PUBLIC_DECK_SEARCH_STORE_CASES } from "./testing/public-deck-search-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

const session = vi.hoisted((): { userId: string | null } => ({ userId: null }));

vi.mock(import("@/lib/db/prisma"), async () => {
  const { PrismaClient: Client } = await import("@prisma/client");
  return {
    prisma: new Client({
      datasourceUrl:
        process.env.CONTRACT_TEST_DATABASE_URL ??
        "postgresql://none:none@127.0.0.1:1/none",
    }),
  };
});
vi.mock(import("@/lib/auth/config"), async (importOriginal) => {
  const original = await importOriginal();
  return Object.assign({}, original, {
    auth: async () =>
      session.userId === null ? null : { user: { id: session.userId } },
  });
});
vi.mock(import("next/cache"), () => ({ revalidateTag: vi.fn() }));

import { DELETE as deleteFolder } from "@/app/api/deck-folders/[folderId]/route";
import { PATCH as moveDeck } from "@/app/api/decks/[id]/folder/route";
import { POST as forkDeck } from "@/app/api/decks/[id]/fork/route";
import { DELETE as deleteDeck, PATCH } from "@/app/api/decks/[id]/route";
import {
  DELETE as unshareDeck,
  POST as shareDeck,
} from "@/app/api/decks/[id]/share/route";
import { PATCH as moveDecks } from "@/app/api/decks/folders/route";
import { prismaAccountStore } from "@/lib/account-deletion/prisma-account-store";

function jsonRequest(method: string, body?: object): Request {
  return new Request("http://localhost/api", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
}

describe.skipIf(!databaseUrl)("the search rows on PostgreSQL", () => {
  const counter = queryCounter(
    databaseUrl ?? "postgresql://none:none@127.0.0.1:1/none"
  );
  const { client } = counter;
  const { seedPlayer, seedDeck, removePlayers } = prismaSearchDecks(client);
  let ownerId = "";

  /** A public deck of the signed-in player, with its row. */
  async function listedDeck(overrides: Partial<DeckForSearch> = {}) {
    const { id } = await seedDeck(deckForSearch(overrides), ownerId);
    await client.$transaction((tx) => syncDeckSearchRows(tx, [id]));
    return id;
  }

  const rowOf = (deckId: string) =>
    client.publicDeckSearch.findUnique({ where: { deckId } });

  /** What a rebuild of these decks alone would change. */
  function dryRebuild(deckIds: readonly string[]) {
    const source = prismaPublicDeckSearchRebuildSource(client);
    let isRead = false;
    return rebuildPublicDeckSearch(
      {
        holding: source.holding,
        deckIdsAfter: () => {
          const ids = isRead ? [] : deckIds;
          isRead = true;
          return Promise.resolve(ids);
        },
      },
      { dryRun: true, batchSize: 50, now: new Date() }
    );
  }

  async function expectInStep(deckIds: readonly string[], listed: number) {
    expect(await dryRebuild(deckIds)).toEqual({
      added: 0,
      changed: 0,
      removed: 0,
      unchanged: listed,
    });
  }

  beforeEach(async () => {
    ownerId = await seedPlayer();
    session.userId = ownerId;
  });
  afterAll(async () => {
    await removePlayers();
    await client.$disconnect();
  });

  describe("the store's contract", () => {
    it.each([...PUBLIC_DECK_SEARCH_STORE_CASES])("$name", async ({ run }) => {
      await run({ store: prismaPublicDeckSearchStore(client), seedDeck });
    });
  });

  it("follows a deck made public, renamed, then private", async () => {
    const { id } = await seedDeck(deckForSearch({ isPublic: false }), ownerId);
    const context = { params: Promise.resolve({ id }) };

    await PATCH(jsonRequest("PATCH", { isPublic: true }), context);
    expect(await rowOf(id)).toMatchObject({ ownerId, name: "Counters" });
    await expectInStep([id], 1);

    await PATCH(jsonRequest("PATCH", { name: "Infect" }), context);
    expect(await rowOf(id)).toMatchObject({ name: "Infect" });
    await expectInStep([id], 1);

    await PATCH(jsonRequest("PATCH", { isPublic: false }), context);
    expect(await rowOf(id)).toBeNull();
  });

  it("follows the date a share or a folder move gives the deck", async () => {
    const id = await listedDeck();
    const other = await listedDeck({ name: "Other" });
    const folder = await client.deckFolder.create({
      data: { name: "Favourites", userId: ownerId },
    });
    const context = { params: Promise.resolve({ id }) };

    const answers = [
      await shareDeck(jsonRequest("POST"), context),
      await unshareDeck(jsonRequest("DELETE"), context),
      await moveDeck(jsonRequest("PATCH", { folderId: folder.id }), context),
    ];
    await expectInStep([id], 1);
    answers.push(
      await moveDecks(
        jsonRequest("PATCH", { deckIds: [id, other], folderId: folder.id })
      )
    );
    await expectInStep([id, other], 2);
    answers.push(
      await deleteFolder(jsonRequest("DELETE"), {
        params: Promise.resolve({ folderId: folder.id }),
      })
    );
    await expectInStep([id, other], 2);

    expect(answers.map(({ ok }) => ok)).toEqual(answers.map(() => true));
  });

  function decide(action: "hide" | "restore", target: ModeratedTarget) {
    const draft = {
      target,
      authorId: ownerId,
      moderatorId: ownerId,
      facts: "Because.",
    };
    return prismaDecisionStore(client).apply(
      action === "hide"
        ? { ...draft, action, ground: "rules", reportIds: [] }
        : { ...draft, action }
    );
  }

  it("drops a deck a moderator hides, and lists it again on a restore", async () => {
    const id = await listedDeck();

    await decide("hide", { type: "deck", id });
    expect(await rowOf(id)).toBeNull();

    await decide("restore", { type: "deck", id });
    await expectInStep([id], 1);
  });

  it("drops every deck of a hidden profile, and lists them again on a restore", async () => {
    const ids = [await listedDeck(), await listedDeck({ name: "Other" })];

    await decide("hide", { type: "profile", id: ownerId });
    expect(await Promise.all(ids.map(rowOf))).toEqual([null, null]);

    await decide("restore", { type: "profile", id: ownerId });
    await expectInStep(ids, 2);
  });

  it("never lists a deck published while its owner's profile is being hidden", async () => {
    const { id } = await seedDeck(deckForSearch({ isPublic: false }), ownerId);

    await Promise.all([
      decide("hide", { type: "profile", id: ownerId }),
      PATCH(jsonRequest("PATCH", { isPublic: true }), {
        params: Promise.resolve({ id }),
      }),
    ]);

    expect(await rowOf(id)).toBeNull();
  });

  it("gives a fork, which is private, no row", async () => {
    const id = await listedDeck();
    session.userId = await seedPlayer();

    await forkDeck(jsonRequest("POST"), { params: Promise.resolve({ id }) });

    const fork = await client.deck.findFirstOrThrow({
      where: { forkedFromDeckId: id },
    });
    expect(await rowOf(fork.id)).toBeNull();
    await expectInStep([fork.id], 0);
  });

  it("loses the row with the deck, and with the account", async () => {
    const [deleted, erased] = [await listedDeck(), await listedDeck()];

    await deleteDeck(jsonRequest("DELETE"), {
      params: Promise.resolve({ id: deleted }),
    });
    expect(await rowOf(deleted)).toBeNull();

    await prismaAccountStore(client).erase(ownerId);
    expect(await rowOf(erased)).toBeNull();
  });

  it("undoes the row with the write when their transaction fails", async () => {
    const id = await listedDeck();

    await expect(
      client.$transaction(async (tx) => {
        await tx.deck.update({ where: { id }, data: { name: "Infect" } });
        await syncDeckSearchRows(tx, [id]);
        await tx.$executeRaw`SELECT 1 / 0`;
      })
    ).rejects.toThrow();

    expect(await rowOf(id)).toMatchObject({ name: "Counters" });
  });

  it.each([
    ["a private deck", false, 2],
    ["a listed deck", true, 4],
  ])("adds few statements to the save of %s", async (_what, isPublic, most) => {
    const { id } = await seedDeck(deckForSearch({ isPublic }), ownerId);

    const { statements } = await counter.record(() =>
      client.$transaction((tx) => syncDeckSearchRows(tx, [id]))
    );

    const sent = statements.filter((sql) => !/^(BEGIN|COMMIT)/.test(sql));
    expect(sent).toHaveLength(most);
  });
});
