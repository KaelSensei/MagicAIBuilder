/**
 * Playtests of a build (I-55 7.6): a run is filed under a snapshot of the build's own list, and
 * neither its cards nor its result is ever taken for the main build's.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as listVersions } from "@/app/api/decks/[id]/snapshots/route";
import {
  DELETE as deleteVersion,
  GET as readVersion,
} from "@/app/api/decks/[id]/snapshots/[snapshotId]/route";
import { buildCardOf, changesBetween } from "@/lib/deck/builds/build-rows";
import {
  deckCard,
  FAKE_DECK,
  playtestDb,
  type FakeDeckCard,
} from "@/test/playtest-db-fake";

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { playtestDb: db } = await import("@/test/playtest-db-fake");
  return stubPrisma(await importOriginal(), db.prisma);
});

const signedIn = vi.hoisted(() => ({ id: "owner-1" }));
vi.mock(import("@/lib/auth/config"), async (importOriginal) => ({
  ...(await importOriginal()),
  auth: vi.fn().mockImplementation(async () => ({ user: { ...signedIn } })),
}));

import { GET, POST } from "./route";

const ATRAXA = deckCard("Atraxa, Praetors' Voice", {
  isCommander: true,
  category: "commander",
});
const RING = deckCard("Sol Ring", { notes: "private" });
const FORESTS = deckCard("Forest", { quantity: 10 });
const SIGNET = deckCard("Arcane Signet", { scryfallId: "signet-of-the-build" });
const MAIN = [ATRAXA, RING, FORESTS];
/** The build plays a Signet for the Ring, and 8 Forests. */
const TABLE_CARDS = [ATRAXA, SIGNET, deckCard("Forest", { quantity: 8 })];
const TABLE = { id: "build-table", name: "Table B2" };

const URL_OF_RUNS = `http://localhost/api/decks/${FAKE_DECK.id}/playtest-sessions`;
const params = () => ({ params: Promise.resolve({ id: FAKE_DECK.id }) });

const record = (body: object = {}) =>
  POST(
    new Request(URL_OF_RUNS, {
      method: "POST",
      body: JSON.stringify({ result: "win", turns: 8, ...body }),
    }),
    params()
  );
const recordTable = (body: object = {}) =>
  record({ buildId: TABLE.id, ...body });

const read = async (buildId?: string) => {
  const query = buildId === undefined ? "" : `?build=${buildId}`;
  const answer = await GET(new Request(`${URL_OF_RUNS}${query}`), params());
  return answer.json();
};

/** Saves the build as the difference between the main build of now and these cards. */
const saveTable = (
  wanted: readonly FakeDeckCard[] = TABLE_CARDS,
  name = TABLE.name
) =>
  playtestDb.saveBuild(
    { ...TABLE, name },
    changesBetween(MAIN.map(buildCardOf), wanted.map(buildCardOf))
  );

const cardsOf = (cardList: unknown) => {
  if (!Array.isArray(cardList)) throw new Error("No card list");
  return cardList.map(({ name, quantity, scryfallId }) => [
    name,
    quantity,
    scryfallId,
  ]);
};

beforeEach(() => {
  signedIn.id = FAKE_DECK.userId;
  playtestDb.reset(MAIN);
  saveTable();
});

describe("recording a run of a build", () => {
  it("files it under a snapshot of the build's list, in the build's printings", async () => {
    expect((await recordTable()).status).toBe(201);

    const [snapshot] = playtestDb.snapshots();
    expect(playtestDb.snapshots()).toHaveLength(1);
    expect(playtestDb.sessions()).toEqual([
      expect.objectContaining({ snapshotId: snapshot.id, result: "win" }),
    ]);
    expect(snapshot.name).toMatch(
      /^Playtest · Table B2 · \d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC$/
    );
    expect(snapshot).toMatchObject({
      commander: ATRAXA.name,
      cardCount: 10,
    });
    expect(cardsOf(snapshot.cardList)).toEqual([
      [ATRAXA.name, 1, ATRAXA.scryfallId],
      ["Forest", 8, FORESTS.scryfallId],
      ["Arcane Signet", 1, "signet-of-the-build"],
    ]);
  });

  it("uses one snapshot for as long as the build's list stays the same", async () => {
    await recordTable();
    await recordTable({ result: "loss" });
    saveTable([ATRAXA, SIGNET]);
    await recordTable();

    const [first, second, third] = playtestDb.sessions();
    expect(second.snapshotId).toBe(first.snapshotId);
    expect(third.snapshotId).not.toBe(first.snapshotId);
    expect(playtestDb.snapshots()).toHaveLength(2);
  });

  it("never shares a snapshot with the main build, nor with another build, of the same cards", async () => {
    saveTable(MAIN);
    playtestDb.saveBuild({ id: "build-other", name: "Other" }, []);

    await record();
    await recordTable();
    await record({ buildId: "build-other" });
    await record();

    const [main, table, other, mainAgain] = playtestDb
      .sessions()
      .map(({ snapshotId }) => snapshotId);
    expect(new Set([main, table, other]).size).toBe(3);
    expect(mainAgain).toBe(main);
  });

  it("files a held change as the build's screen shows it: with the main build's copies", async () => {
    // The main build moved on the Forests after the build had changed them.
    playtestDb.saveCards([ATRAXA, RING, deckCard("Forest", { quantity: 12 })]);

    await recordTable();

    expect(cardsOf(playtestDb.snapshots()[0].cardList)).toContainEqual([
      "Forest",
      12,
      FORESTS.scryfallId,
    ]);
  });

  it("stores nothing for a build the deck does not have", async () => {
    const answer = await record({ buildId: "build-of-another-deck" });

    expect(answer.status).toBe(404);
    expect(playtestDb.snapshots()).toEqual([]);
    expect(playtestDb.sessions()).toEqual([]);
  });

  it("stores nothing for a player who does not own the deck", async () => {
    signedIn.id = "somebody-else";

    expect((await recordTable()).status).toBe(404);
    expect(playtestDb.sessions()).toEqual([]);
  });

  it("stores nothing for a build without a card: there was no game", async () => {
    saveTable([]);

    expect((await recordTable()).status).toBe(422);
    expect(playtestDb.sessions()).toEqual([]);
  });

  it("refuses a run that names a build and a saved version at once", async () => {
    await record();
    const [{ id: snapshotId }] = playtestDb.snapshots();

    expect((await recordTable({ snapshotId })).status).toBe(400);
    expect(playtestDb.sessions()).toHaveLength(1);
  });

  it.each(["", "  ", 7])("refuses the build id %j", async (buildId) => {
    expect((await record({ buildId })).status).toBe(400);
  });

  it("answers the build's runs, not the main build's", async () => {
    await record({ result: "loss" });

    const { sessions, summary } = await (await recordTable()).json();

    expect(sessions).toHaveLength(1);
    expect(summary).toMatchObject({ total: 1, winRate: 100 });
  });
});

describe("reading the runs", () => {
  it("counts the main build's alone, and names the builds played apart", async () => {
    await record({ result: "loss" });
    await recordTable();
    await recordTable();

    const { sessions, summary, builds } = await read();

    expect(sessions).toHaveLength(1);
    expect(summary).toMatchObject({ total: 1, winRate: 0 });
    expect(builds).toEqual([{ ...TABLE, games: 2, isDeleted: false }]);
  });

  it("keeps a run filed under no snapshot any more with the main build", async () => {
    await record();
    const [{ id }] = playtestDb.snapshots();
    await playtestDb.prisma.playtestSession.create({
      data: { ...playtestDb.sessions()[0], snapshotId: null },
    });
    await recordTable();

    const { sessions } = await read();

    expect(
      sessions.map(({ snapshotId }: { snapshotId?: string }) => snapshotId)
    ).toEqual([undefined, id]);
  });

  it("counts one build's alone when asked for it", async () => {
    await record({ result: "loss" });
    await recordTable();

    const { sessions, summary, builds } = await read(TABLE.id);

    expect(sessions).toHaveLength(1);
    expect(summary).toMatchObject({ total: 1, winRate: 100 });
    expect(builds).toBeUndefined();
    expect(await read("another-build")).toMatchObject({
      sessions: [],
      summary: { total: 0 },
    });
  });

  it("names no build while none was played", async () => {
    await record();

    expect((await read()).builds).toEqual([]);
  });

  it("calls a build by its name of now, with the runs of every version of it", async () => {
    await recordTable();
    saveTable([ATRAXA, SIGNET], "Kitchen table");
    await recordTable();

    expect((await read()).builds).toEqual([
      { id: TABLE.id, name: "Kitchen table", games: 2, isDeleted: false },
    ]);
  });

  it("counts no other player's runs of the same build", async () => {
    await recordTable();
    await playtestDb.prisma.playtestSession.create({
      data: { ...playtestDb.sessions()[0], userId: "somebody-else" },
    });

    expect((await read()).builds).toEqual([
      { ...TABLE, games: 1, isDeleted: false },
    ]);
    expect((await read(TABLE.id)).sessions).toHaveLength(1);
  });

  it("names the builds in the order of their names", async () => {
    playtestDb.saveBuild({ id: "build-budget", name: "Budget" }, []);
    await recordTable();
    await record({ buildId: "build-budget" });

    expect(
      (await read()).builds.map(({ name }: { name: string }) => name)
    ).toEqual(["Budget", TABLE.name]);
  });

  it("gives back what the player noted of a run", async () => {
    const noted = {
      notes: "Slow start",
      proposedChange: "One more land",
      difficulty: "mid-range",
      cardsSeen: 12,
      additionalCardsSeen: 5,
    };
    expect((await recordTable(noted)).status).toBe(201);

    expect((await read(TABLE.id)).sessions).toEqual([
      expect.objectContaining(noted),
    ]);
  });

  it("still keeps the runs of a deleted build out of the main build's", async () => {
    await record();
    await recordTable();
    playtestDb.deleteBuild(TABLE.id);

    const { summary, builds } = await read();

    expect(summary.total).toBe(1);
    expect(builds).toEqual([{ ...TABLE, games: 1, isDeleted: true }]);
  });

  it("counts a run of a build's saved version for that build", async () => {
    await recordTable();
    const [{ id: snapshotId }] = playtestDb.snapshots();

    expect((await record({ snapshotId })).status).toBe(201);

    expect((await read()).summary.total).toBe(0);
    expect((await read(TABLE.id)).summary.total).toBe(2);
  });
});

describe("deleting the version a build was played as", () => {
  const versionParams = (snapshotId: string) => ({
    params: Promise.resolve({ id: FAKE_DECK.id, snapshotId }),
  });
  const request = new Request("http://localhost");

  it("takes it and its cards away, and leaves the runs with the build", async () => {
    await recordTable();
    const [{ id }] = playtestDb.snapshots();

    expect((await deleteVersion(request, versionParams(id))).status).toBe(200);

    expect(await (await listVersions(request, params())).json()).toEqual([]);
    expect((await readVersion(request, versionParams(id))).status).toBe(404);
    expect((await deleteVersion(request, versionParams(id))).status).toBe(404);
    expect(JSON.stringify(playtestDb.snapshots())).not.toContain("Signet");
    expect((await read()).summary.total).toBe(0);
    expect((await read(TABLE.id)).summary.total).toBe(1);
  });

  it("files the next run of the same list under a new version", async () => {
    await recordTable();
    const [{ id }] = playtestDb.snapshots();
    await deleteVersion(request, versionParams(id));

    await recordTable();

    expect(playtestDb.sessions()[1].snapshotId).not.toBe(id);
    expect(await (await listVersions(request, params())).json()).toHaveLength(
      1
    );
  });
});
