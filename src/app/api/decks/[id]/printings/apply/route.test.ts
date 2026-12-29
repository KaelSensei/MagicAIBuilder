// @vitest-environment node
/**
 * The player's printing rule on a whole deck (I-57 slice 9): the review, the write, its undo, and
 * who may ask.
 *
 * Sociable: the real routes, rule, resolver, use cases and Prisma adapter, on the in-memory tables.
 * MSW stands in for Scryfall, with the fake search behind it. The adapter is tested against
 * PostgreSQL by its own contract.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { preferenceOf } from "@/lib/printing/printing-preference";
import { DEFAULT_PRINTING_RULE } from "@/lib/printing/printing-rule";
import { fakeScryfallSearch } from "@/lib/printing/testing/fake-scryfall-search";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { CARDS_DECK, deckCardsDb } from "@/test/deck-cards-db-fake";
import { setupMsw } from "@/test/msw";
import { deckCard } from "@/test/playtest-db-fake";
import { answerPastTheLimit } from "@/test/route-budget";

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  collection: vi.fn(),
  rule: vi.fn(),
  deckRule: vi.fn(),
  pins: vi.fn(),
  cache: new Map<string, { readonly data: unknown; readonly cachedAt: Date }>(),
}));
vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { deckCardsDb: db } = await import("@/test/deck-cards-db-fake");
  return stubPrisma(await importOriginal(), {
    ...db.prisma,
    printingPreference: { findUnique: fake.rule },
    deckPrintingRule: { findFirst: fake.deckRule },
    printingPin: { findMany: fake.pins },
    collectionCard: { findMany: fake.collection },
    cardCache: {
      findUnique: async ({ where }: { where: { scryfallId: string } }) =>
        fake.cache.get(where.scryfallId) ?? null,
      upsert: async ({
        create,
      }: {
        create: { scryfallId: string; data: unknown; cachedAt: Date };
      }) => fake.cache.set(create.scryfallId, create),
      deleteMany: async () => ({ count: 0 }),
      count: async () => fake.cache.size,
    },
  });
});

import { POST as REVERT } from "@/app/api/decks/[id]/change-sets/[changeSetId]/revert/route";
import { POST as PREVIEW } from "@/app/api/decks/[id]/printings/preview/route";
import { POST as APPLY } from "./route";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;
/** Two printings of a card: an old one, and the one the rule "newest" gives. */
const printingsOf = (
  name: string,
  nth: number
): readonly [ScryfallCard, ScryfallCard] => [
  aScryfallCard({
    id: id(nth),
    name,
    set: "old",
    set_name: "Old Set",
    collector_number: "1",
    released_at: "1999-01-01",
    prices: { usd: "9.00" },
  }),
  aScryfallCard({
    id: id(nth + 1),
    name,
    set: "new",
    set_name: "New Set",
    collector_number: "2",
    released_at: "2026-01-01",
    prices: { usd: "0.50" },
    image_uris: {
      grid: `https://cards.scryfall.io/grid/front/${id(nth + 1)}.webp`,
      art: `https://cards.scryfall.io/art/front/${id(nth + 1)}.webp`,
    },
  }),
];
const BOSS = printingsOf("Boss", 10);
const OPT = printingsOf("Opt", 20);
const RING = printingsOf("Ring", 30);

const Identifiers = z.object({
  identifiers: z.array(z.object({ id: z.string() })),
});
let printings: readonly ScryfallCard[] = [];
let scryfall = fakeScryfallSearch([]);
setupMsw(
  http.get("https://api.scryfall.com/cards/search", async ({ request }) => {
    const query = new URL(request.url).searchParams.get("q") ?? "";
    const answer = await scryfall.search(query);
    return answer.kind === "found"
      ? HttpResponse.json(answer.data)
      : new HttpResponse(null, { status: 503 });
  }),
  http.post(
    "https://api.scryfall.com/cards/collection",
    async ({ request }) => {
      const { identifiers } = Identifiers.parse(await request.json());
      const asked = new Set(identifiers.map((one) => one.id));
      return HttpResponse.json({
        object: "list",
        not_found: [],
        data: printings.filter((card) => asked.has(card.id)),
      });
    }
  )
);
const scryfallKnows = (cards: readonly ScryfallCard[]) => {
  printings = cards;
  scryfall = fakeScryfallSearch(cards);
};
const scryfallIsSilent = () => {
  scryfall = fakeScryfallSearch([], () => ({ kind: "failed", status: 503 }));
};

const rowOf = (
  [old]: readonly [ScryfallCard, ScryfallCard],
  overrides: Parameters<typeof deckCard>[1] = {}
) =>
  deckCard(old.name, {
    deckId: CARDS_DECK.id,
    scryfallId: old.id,
    price: 9,
    imageUri: "old.jpg",
    artCropUri: "old-art.jpg",
    ...overrides,
  });

const request = (body?: unknown) =>
  new Request("http://localhost/", {
    method: "POST",
    ...(body !== undefined && {
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  });
const params = (deckId: string) => ({
  params: Promise.resolve({ id: deckId }),
});
const preview = (deckId = CARDS_DECK.id) => PREVIEW(request(), params(deckId));
const OPT_LINE = { cardId: "card-opt", scryfallId: OPT[1].id };
const BODY = {
  expectedVersion: 7,
  snapshotName: "Before my printing rule",
  lines: [OPT_LINE],
};
const apply = (body: unknown = BODY, deckId = CARDS_DECK.id) =>
  APPLY(request(body), params(deckId));
const held = (name: string) =>
  deckCardsDb.cards().find((card) => card.name === name);

/** The limiter outlives a test, so each test is another player. */
let visit = 0;
let player = "";

beforeEach(() => {
  visit += 1;
  vi.stubEnv("PLAYWRIGHT_TEST", "0");
  player = `player-${visit}`;
  fake.auth.mockResolvedValue({ user: { id: player } });
  fake.collection.mockResolvedValue([]);
  fake.pins.mockResolvedValue([]);
  fake.deckRule.mockResolvedValue(null);
  fake.rule.mockResolvedValue(
    preferenceOf({ ...DEFAULT_PRINTING_RULE, order: { kind: "newest" } })
  );
  fake.cache.clear();
  scryfallKnows([...BOSS, ...OPT, ...RING]);
  deckCardsDb.reset(
    [
      rowOf(OPT, { quantity: 2, notes: "Mine" }),
      rowOf(RING, { printingSource: "explicit" }),
      rowOf(BOSS, { isCommander: true, category: "commander" }),
    ],
    { ...CARDS_DECK, userId: player, commanderId: BOSS[0].id }
  );
});

describe("POST /api/decks/[id]/printings/preview", () => {
  it("shows every row the rule would change, its two printings, and writes nothing", async () => {
    const before = deckCardsDb.cards();

    const answer = await (await preview()).json();

    expect(answer).toMatchObject({
      kind: "ready",
      deckVersion: 7,
      followingCount: 0,
      undecided: [],
    });
    expect(answer.lines.map(({ name }: { name: string }) => name)).toEqual([
      "Boss",
      "Opt",
      "Ring",
    ]);
    expect(answer.lines[1]).toEqual({
      cardId: "card-opt",
      name: "Opt",
      quantity: 2,
      isPlayed: true,
      current: {
        source: "legacy",
        priceUsd: 9,
        imageUri: "old.jpg",
        details: {
          setCode: "old",
          setName: "Old Set",
          collectorNumber: "1",
          treatments: [],
        },
      },
      proposed: {
        scryfallId: OPT[1].id,
        source: "rule",
        priceUsd: 0.5,
        imageUri: OPT[1].image_uris?.grid,
        brokenExclusions: [],
        details: {
          setCode: "new",
          setName: "New Set",
          collectorNumber: "2",
          treatments: [],
        },
      },
    });
    expect(answer.lines[2].current.source).toBe("explicit");
    expect(deckCardsDb.cards()).toEqual(before);
    expect(deckCardsDb.deck().version).toBe(7);
  });

  it("says so for a player who saved no rule, and asks Scryfall nothing", async () => {
    fake.rule.mockResolvedValue(null);

    expect(await (await preview()).json()).toEqual({ kind: "noRule" });
    expect(scryfall.queries).toEqual([]);
  });

  it("proposes the player's own copy first when the rule says so", async () => {
    fake.rule.mockResolvedValue(
      preferenceOf({ ...DEFAULT_PRINTING_RULE, ownedFirst: true })
    );
    fake.collection.mockResolvedValue([{ name: "Opt", scryfallId: OPT[1].id }]);

    const { lines } = await (await preview()).json();

    expect(
      lines.find(({ name }: { name: string }) => name === "Opt").proposed
    ).toMatchObject({ scryfallId: OPT[1].id, source: "owned" });
  });

  it("proposes the printing the player pinned before the rule's, and applies it as a pin", async () => {
    // The rule gives the newest: only the pin can leave the old one in place, or bring it back.
    fake.pins.mockResolvedValue([
      { cardName: "Boss", scryfallId: BOSS[0].id },
      { cardName: "Opt", scryfallId: OPT[1].id },
    ]);

    const { lines } = await (await preview()).json();

    expect(
      lines.map(
        ({ name, proposed }: { name: string; proposed: { source: string } }) =>
          `${name}: ${proposed.source}`
      )
    ).toEqual(["Opt: pin", "Ring: rule"]);
    expect((await apply()).status).toBe(201);
    expect(held("Opt")).toMatchObject({
      scryfallId: OPT[1].id,
      printingSource: "pin",
    });
  });

  it("still asks for a rule of a player who only pinned printings", async () => {
    fake.rule.mockResolvedValue(null);
    fake.pins.mockResolvedValue([{ cardName: "Opt", scryfallId: OPT[1].id }]);

    expect(await (await preview()).json()).toEqual({ kind: "noRule" });
  });

  // Slice 10: the review and the write ask the same rule.
  it("follows the deck's own rule, for a player who saved none, and applies it", async () => {
    fake.deckRule.mockResolvedValue(await fake.rule());
    fake.rule.mockResolvedValue(null);

    expect(await (await preview()).json()).toMatchObject({
      kind: "ready",
      isDeckRule: true,
    });
    expect((await apply()).status).toBe(201);
    expect(held("Opt")).toMatchObject({
      scryfallId: OPT[1].id,
      printingSource: "rule",
    });
    expect(fake.deckRule).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { deckId: CARDS_DECK.id, deck: { userId: player } },
      })
    );
  });

  it("names the cards Scryfall gave no answer for, and changes none of them", async () => {
    scryfallIsSilent();

    const answer = await (await preview()).json();

    expect(answer.lines).toEqual([]);
    expect(answer.undecided).toEqual(
      ["Boss", "Opt", "Ring"].map((name) => ({ name, why: "unavailable" }))
    );
  });

  it("asks for a 100-card deck within eight searches, and for none the second time", async () => {
    const deck = Array.from({ length: 100 }, (_, nth) =>
      printingsOf(`Card number ${nth} of the deck`, 1000 + nth * 2)
    );
    scryfallKnows(deck.flat());
    deckCardsDb.reset(
      deck.map((card) => rowOf(card)),
      { ...CARDS_DECK, userId: player }
    );

    const { lines } = await (await preview()).json();

    expect(lines).toHaveLength(100);
    expect(scryfall.queries.length).toBeLessThanOrEqual(8);
    const asked = scryfall.queries.length;
    await preview();
    expect(scryfall.queries).toHaveLength(asked);
  });

  it("looks at 300 cards of a larger deck, a hundred at a time, and names the rest", async () => {
    const deck = Array.from({ length: 301 }, (_, nth) =>
      printingsOf(`Card ${nth}`, 1000 + nth * 2)
    );
    scryfallKnows(deck.flat());
    deckCardsDb.reset(
      deck.map((card) => rowOf(card)),
      { ...CARDS_DECK, userId: player }
    );

    const { lines, undecided } = await (await preview()).json();

    expect(lines).toHaveLength(300);
    expect(undecided).toEqual([{ name: "Card 300", why: "overLimit" }]);
    expect(scryfall.queries.length).toBeLessThanOrEqual(24);
  });
});

describe("POST /api/decks/[id]/printings/apply", () => {
  it("changes the checked row and nothing else of it, and records why", async () => {
    const [opt, ring, boss] = deckCardsDb.cards();

    const response = await apply();

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      id: "change-set-1",
      kind: "printingRule",
      appliedAt: "2026-12-27T09:00:00.000Z",
      version: 8,
      snapshotName: "Before my printing rule",
      lines: [{ name: "Opt", from: 2, to: 2 }],
    });
    expect(deckCardsDb.cards()).toEqual([
      {
        ...opt,
        scryfallId: OPT[1].id,
        imageUri: OPT[1].image_uris?.grid,
        artCropUri: OPT[1].image_uris?.art,
        price: 0.5,
        printingSource: "rule",
      },
      ring,
      boss,
    ]);
  });

  it("records the commander's new printing on the deck, and its undo gives everything back", async () => {
    const before = deckCardsDb.cards();
    const boss = { cardId: "card-boss", scryfallId: BOSS[1].id };
    const { id: changeSetId, version } = await (
      await apply({ ...BODY, lines: [OPT_LINE, boss] })
    ).json();
    expect(deckCardsDb.deck().commanderId).toBe(BOSS[1].id);

    const response = await REVERT(request({ expectedVersion: version }), {
      params: Promise.resolve({ id: CARDS_DECK.id, changeSetId }),
    });

    expect(await response.json()).toEqual({ kept: [] });
    expect(deckCardsDb.cards()).toEqual(before);
    expect(deckCardsDb.deck().commanderId).toBe(BOSS[0].id);
  });

  it("answers a repeated request with the first change set", async () => {
    const first = await (await apply()).json();

    const again = await apply();

    expect(again.status).toBe(201);
    expect(await again.json()).toEqual(first);
    expect(deckCardsDb.deck().version).toBe(8);
  });

  it("answers 409 for a deck that is not the one reviewed", async () => {
    const response = await apply({ ...BODY, expectedVersion: 6 });

    expect(response.status).toBe(409);
    expect(held("Opt")?.scryfallId).toBe(OPT[0].id);
  });

  it.each([
    [
      "a printing the rule does not give",
      { ...OPT_LINE, scryfallId: RING[1].id },
      "Opt",
    ],
    ["a row the deck does not hold", { ...OPT_LINE, cardId: "gone" }, "gone"],
  ])("answers 422 for %s, and changes no row", async (_case, line, item) => {
    const boss = { cardId: "card-boss", scryfallId: BOSS[1].id };

    const response = await apply({ ...BODY, lines: [boss, line] });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ items: [item] });
    expect(held("Boss")?.scryfallId).toBe(BOSS[0].id);
    expect(deckCardsDb.deck().version).toBe(7);
  });

  it("answers 424 with the cards Scryfall did not answer for, and changes no row", async () => {
    scryfallIsSilent();

    const response = await apply();

    expect(response.status).toBe(424);
    expect(await response.json()).toMatchObject({ items: ["Opt"] });
    expect(held("Opt")?.scryfallId).toBe(OPT[0].id);
  });

  it.each<[string, unknown]>([
    ["no JSON", "{"],
    ["a price", { ...BODY, lines: [{ ...OPT_LINE, price: 1 }] }],
    ["another field", { ...BODY, rule: "newest" }],
    ["no version", { ...BODY, expectedVersion: undefined }],
    ["a blank snapshot name", { ...BODY, snapshotName: "  " }],
    ["no line", { ...BODY, lines: [] }],
    ["a row twice", { ...BODY, lines: [OPT_LINE, OPT_LINE] }],
    [
      "an id that is no printing",
      { ...BODY, lines: [{ ...OPT_LINE, scryfallId: "opt" }] },
    ],
  ])("answers 400 for a body with %s", async (_case, body) => {
    expect((await apply(body)).status).toBe(400);
    expect(deckCardsDb.deck().version).toBe(7);
  });

  it("reads the 500 rows one write may change, and answers 413 past them", async () => {
    const lines = Array.from({ length: 500 }, (_, nth) => ({
      cardId: `card-of-a-database-id-${nth}`,
      scryfallId: id(nth),
    }));

    expect((await apply({ ...BODY, lines })).status).toBe(422);
    expect((await apply("x".repeat(70_000))).status).toBe(413);
  });
});

describe("who may use them", () => {
  const statuses = async (deckId = CARDS_DECK.id) =>
    (await Promise.all([preview(deckId), apply(BODY, deckId)])).map(
      ({ status }) => status
    );

  it("answers 401 signed out, 403 for another player's deck and 404 for no deck", async () => {
    fake.auth.mockResolvedValue(null);
    expect(await statuses()).toEqual([401, 401]);

    fake.auth.mockResolvedValue({ user: { id: "eve" } });
    expect(await statuses()).toEqual([403, 403]);
    expect(await statuses("gone")).toEqual([404, 404]);
    expect(scryfall.queries).toEqual([]);
  });

  it.each([
    ["decks/[id]/printings/preview", () => preview()],
    ["decks/[id]/printings/apply", () => apply()],
  ])("answers 429 past the limit of %s", async (route, send) => {
    const { status, retryAfter } = await answerPastTheLimit(route, send);

    expect(status).toBe(429);
    expect(Number(retryAfter)).toBeGreaterThan(0);
  });
});
