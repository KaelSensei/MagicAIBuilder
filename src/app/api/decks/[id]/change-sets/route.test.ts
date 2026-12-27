// @vitest-environment node
/**
 * The change set routes (I-58 slice 16, I-76 slice 9): apply once on the reviewed deck, read the
 * newest, take it back, and refuse everybody else.
 *
 * Sociable: the real routes, use cases, rules, card reader and Prisma adapter, on the in-memory
 * tables. Scryfall is served by MSW. The adapter is tested against PostgreSQL by its own contract.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { preferenceOf } from "@/lib/printing/printing-preference";
import { DEFAULT_PRINTING_RULE } from "@/lib/printing/printing-rule";
import { aScryfallCard } from "@/test/builders/scryfall";
import { CARDS_DECK, deckCardsDb } from "@/test/deck-cards-db-fake";
import { setupMsw } from "@/test/msw";
import { deckCard } from "@/test/playtest-db-fake";

const { auth, collection, deckRule } = vi.hoisted(() => ({
  auth: vi.fn(),
  collection: vi.fn(),
  deckRule: vi.fn(),
}));
vi.mock(import("@/lib/auth/config"), () => ({ auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { deckCardsDb: db } = await import("@/test/deck-cards-db-fake");
  return stubPrisma(await importOriginal(), {
    ...db.prisma,
    collectionCard: { findMany: collection },
    printingPin: { findMany: async () => [] },
    printingPreference: { findUnique: async () => null },
    deckPrintingRule: { findFirst: deckRule },
    cardCache: {
      findUnique: () => Promise.resolve(null),
      upsert: () => Promise.resolve({}),
      deleteMany: () => Promise.resolve({ count: 0 }),
      count: () => Promise.resolve(0),
    },
  });
});

import { POST as REVERT } from "./[changeSetId]/revert/route";
import { GET, POST } from "./route";

const scryfall = setupMsw();
const COLLECTION_URL = "https://api.scryfall.com/cards/collection";

const STONE = aScryfallCard({
  name: "Stone",
  type_line: "Artifact",
  legalities: { commander: "legal" },
  prices: { usd: "1.50" },
});
const ISLAND = aScryfallCard({
  id: "00000000-0000-4000-8000-000000000002",
  name: "Island",
  type_line: "Basic Land — Island",
  legalities: { commander: "legal" },
});

type Identifier = { readonly id?: string; readonly name?: string };
const scryfallKnows = (...cards: readonly (typeof STONE)[]) =>
  scryfall.use(
    http.post<never, { identifiers: Identifier[] }>(
      COLLECTION_URL,
      async ({ request }) => {
        const { identifiers } = await request.json();
        return HttpResponse.json({
          data: cards.filter((card) =>
            identifiers.some(
              ({ id, name }) => id === card.id || name === card.name
            )
          ),
          not_found: [],
        });
      }
    )
  );

const BODY = {
  kind: "completion",
  expectedVersion: 7,
  snapshotName: "Before completion",
  ruleVersion: 5,
  cards: [STONE.id],
  basics: [{ name: "Island", count: 3 }],
};

const post = (body: unknown) =>
  new Request("http://localhost/", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const apply = (body: unknown = BODY, deckId = CARDS_DECK.id) =>
  POST(post(body), params(deckId));
const newest = async (deckId = CARDS_DECK.id) =>
  GET(new Request("http://localhost/"), params(deckId));
const revert = (changeSetId: string, body: unknown, deckId = CARDS_DECK.id) =>
  REVERT(post(body), {
    params: Promise.resolve({ id: deckId, changeSetId }),
  });
const deckNames = () =>
  deckCardsDb.cards().map(({ name, quantity }) => `${quantity} ${name}`);

/** The limiter outlives a test, so each test is another player. */
let visit = 0;
let player = "";

beforeEach(() => {
  visit += 1;
  vi.stubEnv("PLAYWRIGHT_TEST", "0");
  player = `player-${visit}`;
  auth.mockResolvedValue({ user: { id: player } });
  collection.mockResolvedValue([{ scryfallId: STONE.id }]);
  deckRule.mockResolvedValue(null);
  const boss = {
    ...deckCard("Boss"),
    deckId: CARDS_DECK.id,
    isCommander: true,
    category: "commander",
  };
  // Bracket 4 has no combo limit, so Commander Spellbook is not asked.
  const deck = { ...CARDS_DECK, userId: player, targetBracket: 4 };
  deckCardsDb.reset([boss], deck);
  scryfallKnows(STONE, ISLAND);
});

describe("POST /api/decks/[id]/change-sets", () => {
  it("applies the cards and basics, and answers what a revert needs", async () => {
    const response = await apply();

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      id: "change-set-1",
      kind: "completion",
      appliedAt: "2026-12-27T09:00:00.000Z",
      version: 8,
      snapshotName: "Before completion",
      lines: [
        { name: "Stone", from: 0, to: 1 },
        { name: "Island", from: 0, to: 3 },
      ],
    });
    expect(deckNames()).toEqual(["1 Boss", "1 Stone", "3 Island"]);
  });

  it("gives the basics the printing of the deck's own rule, for a player who saved none", async () => {
    const byRule = { ...ISLAND, id: "00000000-0000-4000-8000-000000000003" };
    deckRule.mockResolvedValue({
      ...preferenceOf(DEFAULT_PRINTING_RULE),
      ownedFirst: false,
    });
    scryfall.use(
      http.get("https://api.scryfall.com/cards/search", () =>
        HttpResponse.json({
          object: "list",
          total_cards: 1,
          has_more: false,
          data: [byRule],
        })
      )
    );

    expect((await apply()).status).toBe(201);

    expect(deckRule).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { deckId: CARDS_DECK.id, deck: { userId: player } },
      })
    );
    const island = deckCardsDb.cards().find(({ name }) => name === "Island");
    expect(island).toMatchObject({
      scryfallId: byRule.id,
      printingSource: "rule",
    });
  });

  it("answers a repeated request with the first change set, whatever the order of its lines", async () => {
    const first = await (await apply()).json();

    const again = await apply({ ...BODY, basics: [...BODY.basics] });

    expect(again.status).toBe(201);
    expect(await again.json()).toEqual(first);
    expect(deckNames()).toEqual(["1 Boss", "1 Stone", "3 Island"]);
  });

  it("answers 409 for a deck that is not the one reviewed", async () => {
    const response = await apply({ ...BODY, expectedVersion: 6 });

    expect(response.status).toBe(409);
    expect(deckNames()).toEqual(["1 Boss"]);
  });

  it("answers 422 with the cards no longer owned", async () => {
    collection.mockResolvedValue([]);

    const response = await apply();

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ items: [STONE.id] });
    expect(collection).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: player }),
      })
    );
  });

  it("answers 424 with the cards Scryfall gave no data for", async () => {
    scryfall.use(
      http.post(COLLECTION_URL, () => HttpResponse.json({}, { status: 500 }))
    );

    const response = await apply();

    expect(response.status).toBe(424);
    expect(await response.json()).toMatchObject({
      items: [STONE.id, "Island"],
    });
    expect(deckNames()).toEqual(["1 Boss"]);
  });

  it.each<[string, unknown]>([
    ["no JSON", "{"],
    ["another kind", { ...BODY, kind: "manaBase" }],
    ["a price", { ...BODY, price: 1 }],
    ["no version", { ...BODY, expectedVersion: undefined }],
    ["a blank snapshot name", { ...BODY, snapshotName: "  " }],
    ["nothing to add", { ...BODY, cards: [], basics: [] }],
    ["a card twice", { ...BODY, cards: [STONE.id, STONE.id] }],
    ["an id that is no printing", { ...BODY, cards: ["opt"] }],
    [
      "more than a hundred cards",
      {
        ...BODY,
        cards: Array.from(
          { length: 101 },
          (_, index) =>
            `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`
        ),
      },
    ],
    [
      "a land that is no basic",
      { ...BODY, basics: [{ name: "Opt", count: 1 }] },
    ],
    ["no copy of a basic", { ...BODY, basics: [{ name: "Island", count: 0 }] }],
    [
      "a basic twice",
      {
        ...BODY,
        basics: [
          { name: "Island", count: 1 },
          { name: "Island", count: 2 },
        ],
      },
    ],
  ])("answers 400 for a body with %s", async (_case, body) => {
    expect((await apply(body)).status).toBe(400);
    expect(deckNames()).toEqual(["1 Boss"]);
  });

  it("answers 429 past twenty writes a minute", async () => {
    const answers = await Array.from({ length: 21 }).reduce<Promise<number[]>>(
      async (before) => [...(await before), (await apply()).status],
      Promise.resolve([])
    );

    expect(answers.filter((status) => status === 201)).toHaveLength(20);
    expect(answers.at(-1)).toBe(429);
  });

  it("answers 413 for a body past its limit", async () => {
    expect((await apply("x".repeat(17_000))).status).toBe(413);
  });
});

describe("a swap for an owned card (I-76 requirement 9.3)", () => {
  const DRAW = "Draw three cards.";
  const INSIGHT = aScryfallCard({
    id: "00000000-0000-4000-8000-000000000003",
    name: "Insight",
    type_line: "Sorcery",
    oracle_text: DRAW,
    legalities: { commander: "legal" },
  });
  const SWAP = {
    kind: "substitute",
    expectedVersion: 7,
    snapshotName: "Before swap",
    ruleVersion: 1,
    cardId: "row-study",
    scryfallId: INSIGHT.id,
  };
  const zones = () =>
    deckCardsDb.cards().map(({ name, zone }) => `${name} ${zone}`);

  beforeEach(() => {
    const boss = {
      ...deckCard("Boss"),
      deckId: CARDS_DECK.id,
      isCommander: true,
      category: "commander",
    };
    const study = {
      ...deckCard("Study"),
      id: "row-study",
      deckId: CARDS_DECK.id,
      typeLine: "Enchantment",
      oracleText: DRAW,
      notes: "Best draw",
      printingSource: "pin",
    };
    const deck = { ...CARDS_DECK, userId: player, targetBracket: 4 };
    deckCardsDb.reset([boss, study], deck);
    collection.mockResolvedValue([{ scryfallId: INSIGHT.id }]);
    scryfallKnows(INSIGHT);
  });

  it("is one change set, sent twice or not, and its revert restores the row exactly", async () => {
    const before = deckCardsDb.cards();

    const response = await apply(SWAP);

    expect(response.status).toBe(201);
    const changeSet = await response.json();
    expect(changeSet).toMatchObject({
      kind: "substitute",
      version: 8,
      snapshotName: "Before swap",
      lines: expect.arrayContaining([
        { name: "Study", from: 1, to: 0 },
        { name: "Study", from: 0, to: 1, inConsidering: true },
        { name: "Insight", from: 0, to: 1 },
      ]),
    });
    expect(zones()).toEqual(["Boss main", "Study maybeboard", "Insight main"]);
    expect(deckCardsDb.cards().at(-1)).toMatchObject({
      printingSource: "owned",
    });
    expect(await (await apply(SWAP)).json()).toEqual(changeSet);

    const { id, version } = changeSet;
    expect((await revert(id, { expectedVersion: version })).status).toBe(200);
    expect(deckCardsDb.cards()).toEqual(before);
  });

  it("answers 422 with the printing when a rule refuses it", async () => {
    scryfallKnows({ ...INSIGHT, oracle_text: "Flying" });

    const response = await apply(SWAP);

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ items: [INSIGHT.id] });
    expect(zones()).toEqual(["Boss main", "Study main"]);
  });

  it.each<[string, unknown]>([
    ["no card", { ...SWAP, cardId: undefined }],
    ["an id that is no printing", { ...SWAP, scryfallId: "opt" }],
    ["the lines of a completion", { ...SWAP, cards: [INSIGHT.id] }],
    ["card data", { ...SWAP, price: 1 }],
  ])("answers 400 for a body with %s", async (_case, body) => {
    expect((await apply(body)).status).toBe(400);
  });
});

describe("GET /api/decks/[id]/change-sets", () => {
  it("answers null, then the applied change set with what a revert does now", async () => {
    expect(await (await newest()).json()).toEqual({ newest: null });
    const changeSet = await (await apply()).json();

    const response = await newest();

    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      newest: {
        changeSet,
        preview: {
          version: 8,
          moves: [
            { name: "Stone", from: 1, to: 0 },
            { name: "Island", from: 3, to: 0 },
          ],
          kept: [],
        },
      },
    });
  });
});

describe("POST /api/decks/[id]/change-sets/[changeSetId]/revert", () => {
  it("takes the change set back", async () => {
    const { id, version } = await (await apply()).json();

    const response = await revert(id, { expectedVersion: version });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ kept: [] });
    expect(deckNames()).toEqual(["1 Boss"]);
  });

  it("answers 409 with what it would do to a deck changed since, and writes nothing", async () => {
    const { id, version } = await (await apply()).json();
    await deckCardsDb.prisma.deckCard.updateMany({
      where: { name: "Stone" },
      data: { notes: "Keep" },
    });
    await deckCardsDb.prisma.deck.update({
      where: { id: CARDS_DECK.id },
      data: { version: 9 },
    });

    const response = await revert(id, { expectedVersion: version });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      preview: {
        version: 9,
        moves: [{ name: "Island", from: 3, to: 0 }],
        kept: [{ name: "Stone", why: "edited" }],
      },
    });
    expect(deckNames()).toEqual(["1 Boss", "1 Stone", "3 Island"]);
  });

  it("answers 404 for an unknown change set and 400 without a version", async () => {
    expect((await revert("unknown", { expectedVersion: 7 })).status).toBe(404);
    expect((await revert("unknown", {})).status).toBe(400);
  });
});

describe("who may use them", () => {
  const everyRoute = (deckId: string) =>
    Promise.all([
      newest(deckId),
      apply(BODY, deckId),
      revert("change-set-1", { expectedVersion: 8 }, deckId),
    ]);
  const statuses = async (deckId = CARDS_DECK.id) =>
    (await everyRoute(deckId)).map(({ status }) => status);

  it("answers 401 signed out, 403 for another player's deck and 404 for no deck", async () => {
    auth.mockResolvedValue(null);
    expect(await statuses()).toEqual([401, 401, 401]);

    auth.mockResolvedValue({ user: { id: "eve" } });
    expect(await statuses()).toEqual([403, 403, 403]);
    expect(await statuses("gone")).toEqual([404, 404, 404]);
    expect(deckNames()).toEqual(["1 Boss"]);
  });
});
