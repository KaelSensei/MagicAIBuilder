// @vitest-environment node
/**
 * Moving the main build from one of its builds (I-55 5.1 to 5.3, 5.6): the player promotes chosen
 * changes, takes a promotion back, or makes a build the main one.
 *
 * Sociable: the real handlers, use cases and rules on the in-memory store, which has the contract
 * of the PostgreSQL one.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { listBuildCards } from "@/app/api/decks/[id]/builds/builds-handler";
import {
  buildCardOf,
  changesBetween,
  type BuildCard,
} from "@/lib/deck/builds/build-rows";
import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import {
  inMemoryDeckBuildStore,
  type InMemoryDeckBuilds,
} from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import {
  everyList,
  listInWords,
} from "@/lib/deck/builds/testing/random-deck-lists";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { makeMainRoute, promoteRoute } from "./move-main-handlers";

const DECK = { userId: "player-1", deckId: "deck-1" };
const leader = (name: string) =>
  newDeckCard(name, { isCommander: true, category: "commander" });
const forests = (quantity: number) =>
  newDeckCard("Forest", { quantity, typeLine: "Basic Land — Forest" });
const ATRAXA = leader("Atraxa");
const STUDY = newDeckCard("Rhystic Study", { notes: "Draws a lot" });
const REMORA = newDeckCard("Mystic Remora");
const MAIN = [ATRAXA, forests(6), STUDY];

const stored = (cards: readonly NewDeckCard[]) =>
  cards.map((card, index) => ({
    notes: null,
    ...card,
    id: `row-${index}`,
    deckId: DECK.deckId,
  }));

let deck: InMemoryDeckBuilds;
let player: string;
let isAllowed: boolean;
let b2: string;
let budget: string;

async function addBuild(
  name: string,
  wanted: readonly NewDeckCard[],
  brackets: { targetBracket: number | null; manualBracket: number | null } = {
    targetBracket: null,
    manualBracket: null,
  }
): Promise<string> {
  const created = await deck.store.create(DECK, {
    details: { name, description: null, ...brackets },
    changes: changesBetween(MAIN.map(buildCardOf), wanted.map(buildCardOf)),
    mainFingerprint: mainFingerprint(MAIN),
  });
  if (created.kind !== "created") throw new Error(created.kind);
  return created.summary.id;
}

beforeEach(async () => {
  player = DECK.userId;
  isAllowed = true;
  deck = inMemoryDeckBuildStore({
    ...DECK,
    name: "Atraxa counters",
    format: "commander",
    targetBracket: 3,
    manualBracket: 4,
    cards: stored(MAIN),
  });
  b2 = await addBuild("Table B2", [ATRAXA, forests(4), REMORA], {
    targetBracket: 2,
    manualBracket: null,
  });
  budget = await addBuild("Budget", [ATRAXA, forests(6)]);
});

const ports = () => ({
  store: deck.store,
  now: () => new Date("2026-12-28T14:32:10.000Z"),
  requireAuth: async () => ({
    session: {
      user: {
        id: player,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        onboardingDone: true,
      },
    },
  }),
  writeBudget: async () => ({
    allowed: isAllowed,
    retryAfterMs: isAllowed ? 0 : 5_000,
  }),
});

/** The preview's read: every list, and the fingerprint a move names. */
async function lists(): Promise<{
  readonly main: readonly BuildCard[];
  readonly version: number;
  readonly listsFingerprint: string;
  readonly builds: Parameters<typeof everyList>[0]["builds"];
}> {
  const response = await listBuildCards(ports())(
    new Request("http://localhost/api/decks/deck-1/build-cards"),
    { params: Promise.resolve({ id: DECK.deckId }) }
  );
  return response.json();
}
const sent = (body: object, buildId: string) =>
  [
    new Request("http://localhost/api/decks/deck-1/builds/b/promote", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: DECK.deckId, buildId }) },
  ] as const;
const promote = (body: object, buildId = b2) =>
  promoteRoute(ports())(...sent(body, buildId));
const makeMain = (body: object, buildId = b2) =>
  makeMainRoute(ports())(...sent(body, buildId));
const promoteNow = async (...places: readonly object[]) =>
  promote({ listsFingerprint: (await lists()).listsFingerprint, places });
const makeMainNow = async (previousName = "Previous main", buildId = b2) =>
  makeMain(
    { listsFingerprint: (await lists()).listsFingerprint, previousName },
    buildId
  );

const FOREST = { name: "Forest", zone: "main" };
const REMORA_IN = { name: "Mystic Remora", zone: "main" };
const mainInWords = async () => listInWords((await lists()).main);
/** The lists without the fingerprint and the version, which every write moves. */
const cardsNow = async () => {
  const read = await lists();
  return { main: listInWords(read.main), builds: everyList(read) };
};

describe("POST …/builds/[buildId]/promote", () => {
  it("gives the main build the changes chosen, and keeps the build's own list", async () => {
    const before = await cardsNow();

    const response = await promoteNow(FOREST, REMORA_IN);

    expect(response.status).toBe(200);
    const after = await lists();
    expect(await response.json()).toEqual({
      snapshotId: "snapshot-1",
      listsFingerprint: after.listsFingerprint,
    });
    expect(await mainInWords()).toEqual(
      listInWords([ATRAXA, forests(4), STUDY, REMORA].map(buildCardOf))
    );
    expect(everyList(after).get("Table B2")).toEqual(
      before.builds.get("Table B2")
    );
    expect(after.builds[0].changes).toMatchObject([
      { change: { name: "Rhystic Study", value: null } },
    ]);
    expect(after.builds[1].changes).toHaveLength(1);
  });

  it("moves the deck's version, so that a tab with the old cards cannot write over them", async () => {
    const { version } = await lists();
    await promoteNow(FOREST);
    expect((await lists()).version).toBe(version + 1);
  });

  it("records a promoted commander on the deck (5.6)", async () => {
    const krenko = await addBuild("Goblins", [
      leader("Krenko"),
      forests(6),
      STUDY,
    ]);

    await promote(
      {
        listsFingerprint: (await lists()).listsFingerprint,
        places: [{ slot: "commander" }],
      },
      krenko
    );

    expect(deck.readDeck()).toMatchObject({
      commanderId: "scryfall-krenko",
      commanderName: "Krenko",
      partnerId: null,
    });
  });

  it("takes a promotion back whole, with the notes and the other builds", async () => {
    const before = await cardsNow();
    const promoted = await promoteNow(
      { name: "Rhystic Study", zone: "main" },
      REMORA_IN,
      FOREST
    );
    const { snapshotId, listsFingerprint } = await promoted.json();

    const undone = await promote({ listsFingerprint, undo: snapshotId });

    expect(undone.status).toBe(200);
    expect(await undone.json()).toMatchObject({ snapshotId: null });
    expect(await cardsNow()).toEqual(before);
    const main = await deck.store.readMain(DECK);
    expect(
      main?.cards.find(({ name }) => name === "Rhystic Study")?.notes
    ).toBe("Draws a lot");
  });

  it("does not take a promotion back once a list has changed since", async () => {
    const { snapshotId, listsFingerprint } = await (
      await promoteNow(FOREST)
    ).json();
    await deck.store.remove({ ...DECK, buildId: budget });

    const undone = await promote({ listsFingerprint, undo: snapshotId });

    expect(undone.status).toBe(409);
    expect(await undone.json()).toMatchObject({ reason: "main-changed" });
  });

  it("does not know another deck's version", async () => {
    const { listsFingerprint } = await lists();
    expect(
      (await promote({ listsFingerprint, undo: "no-version" })).status
    ).toBe(404);
  });

  it("stores nothing when any list changed since the preview", async () => {
    const { listsFingerprint } = await lists();
    await deck.store.remove({ ...DECK, buildId: budget });
    const before = await cardsNow();

    const response = await promote({ listsFingerprint, places: [FOREST] });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "main-changed" });
    expect(await cardsNow()).toEqual(before);
  });

  it("waits for the review of a change set aside (4.4)", async () => {
    deck.setCards(stored([ATRAXA, forests(9), STUDY]));

    const response = await promoteNow(REMORA_IN);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      reason: "held",
      subject: "Forest",
    });
  });

  it("refuses a choice the deck's rules refuse, and one that changes nothing", async () => {
    const two = await addBuild("Pair", [
      ATRAXA,
      forests(6),
      STUDY,
      { ...STUDY, zone: "sideboard" },
    ]);
    const { listsFingerprint } = await lists();
    const before = await cardsNow();

    // CR 903.5b: one card of each name, whatever the zone it is in.
    const past = await promote(
      {
        listsFingerprint,
        places: [{ name: "Rhystic Study", zone: "sideboard" }],
      },
      two
    );
    const none = await promote({
      listsFingerprint,
      places: [{ name: "Opt", zone: "main" }],
    });

    expect([past.status, none.status]).toEqual([422, 422]);
    expect(await past.json()).toMatchObject({
      reason: "copy-limit",
      subject: "Rhystic Study",
    });
    expect(await none.json()).toMatchObject({ reason: "no-change" });
    expect(await cardsNow()).toEqual(before);
  });

  it.each([
    ["no change", { places: [] }],
    ["both a promotion and its undo", { places: [FOREST], undo: "snapshot-1" }],
    ["a field it does not know", { places: [FOREST], preview: true }],
  ])("refuses a body with %s", async (_case, body) => {
    const { listsFingerprint } = await lists();
    expect((await promote({ listsFingerprint, ...body })).status).toBe(400);
  });
});

describe("POST …/builds/[buildId]/make-main", () => {
  it("gives the deck the build's cards and brackets, and keeps the old main build as a build", async () => {
    const before = await cardsNow();

    const response = await makeMainNow("Ancienne principale");

    expect(response.status).toBe(200);
    const after = await cardsNow();
    expect(after.main).toEqual(before.builds.get("Table B2"));
    expect(after.builds).toEqual(
      new Map([...before.builds, ["Ancienne principale", before.main]])
    );
    const [read] = await deck.store.readWhole(DECK.userId, [DECK.deckId]);
    expect(read.main).toMatchObject({ targetBracket: 2, manualBracket: null });
    expect(read.builds[0].changes).toEqual([]);
    expect(read.builds[2].summary).toMatchObject({
      name: "Ancienne principale",
      targetBracket: 3,
      manualBracket: 4,
    });
    const version = await deck.store.readSnapshot(DECK, "snapshot-1");
    expect(version?.cardList).toMatchObject([
      { name: "Atraxa" },
      { name: "Forest", quantity: 6 },
      { name: "Rhystic Study", notes: "Draws a lot" },
    ]);
  });

  it("leaves the mark of a build assembled separately to the old main build (8.2)", async () => {
    await deck.store.edit(
      { ...DECK, buildId: b2 },
      { assembledSeparately: true }
    );

    await makeMainNow("Previous main");

    const [read] = await deck.store.readWhole(DECK.userId, [DECK.deckId]);
    const previous = read.builds.at(-1)?.summary;
    expect(previous?.name).toBe("Previous main");
    expect(await deck.store.separateBuilds(DECK.userId, [DECK.deckId])).toEqual(
      [previous?.id]
    );
  });

  it("marks nothing when only another build was assembled separately", async () => {
    await deck.store.edit(
      { ...DECK, buildId: budget },
      { assembledSeparately: true }
    );

    await makeMainNow();

    expect(await deck.store.separateBuilds(DECK.userId, [DECK.deckId])).toEqual(
      [budget]
    );
  });

  it("keeps the deck's target for a build that has none", async () => {
    await makeMainNow("Previous main", budget);
    expect(await deck.store.readMain(DECK)).toMatchObject({
      targetBracket: 3,
      manualBracket: null,
    });
  });

  it("numbers the old main build when its name is taken", async () => {
    await makeMainNow("Budget");
    expect((await lists()).builds.map(({ name }) => name)).toEqual([
      "Table B2",
      "Budget",
      "Budget 2",
    ]);
  });

  it("comes back to the first main build through the build that kept it", async () => {
    const before = await cardsNow();
    await makeMainNow();
    const previous = (await lists()).builds[2];

    await makeMainNow("Now a build", previous.id);

    expect((await cardsNow()).main).toEqual(before.main);
    expect(await deck.store.readMain(DECK)).toMatchObject({
      targetBracket: 3,
      manualBracket: 4,
    });
  });

  it("names the builds to review first, and stores nothing", async () => {
    const now = [ATRAXA, forests(9), STUDY];
    deck.setCards(stored(now));
    const more = await deck.store.create(DECK, {
      details: {
        name: "More lands",
        description: null,
        targetBracket: null,
        manualBracket: null,
      },
      changes: changesBetween(
        now.map(buildCardOf),
        [ATRAXA, forests(12), STUDY].map(buildCardOf)
      ),
      mainFingerprint: mainFingerprint(now),
    });
    if (more.kind !== "created") throw new Error(more.kind);
    const before = await cardsNow();

    const response = await makeMainNow("Previous main", more.summary.id);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      reason: "review-first",
      builds: ["Table B2"],
    });
    expect(await cardsNow()).toEqual(before);
  });

  it("refuses a build with the main build's cards", async () => {
    const same = await addBuild("Same", MAIN);
    const response = await makeMainNow("Previous main", same);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ reason: "no-change" });
  });

  it("stores nothing when any list changed since the preview", async () => {
    const { listsFingerprint } = await lists();
    await deck.store.remove({ ...DECK, buildId: budget });

    const response = await makeMain({ listsFingerprint, previousName: "Old" });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "main-changed" });
  });

  it("needs a name for the build that keeps the old main build", async () => {
    expect((await makeMainNow(" ")).status).toBe(400);
  });
});

describe.each([
  ["promote", (body: object) => promote({ ...body, places: [FOREST] })],
  ["make-main", (body: object) => makeMain({ ...body, previousName: "Old" })],
])("%s", (_route, send) => {
  it("answers another player as if there were no such build", async () => {
    const { listsFingerprint } = await lists();
    player = "somebody-else";
    expect((await send({ listsFingerprint })).status).toBe(404);
  });

  it("answers 404 once the build is deleted", async () => {
    const { listsFingerprint } = await lists();
    await deck.store.remove({ ...DECK, buildId: b2 });
    expect((await send({ listsFingerprint })).status).toBe(404);
  });

  it("answers 429 past the player's budget, and is never cached", async () => {
    const { listsFingerprint } = await lists();
    isAllowed = false;
    const response = await send({ listsFingerprint });
    expect(response.status).toBe(429);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });
});
