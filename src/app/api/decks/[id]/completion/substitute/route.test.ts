// @vitest-environment node
/**
 * `POST /api/decks/[id]/completion/substitute` (I-76 slice 10), sociable: the real route, reads,
 * roles, rules and engine. Only the database, the session, Scryfall and Commander Spellbook are stood
 * in for.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { spellbookAnswers } from "@/modules/combos/testing/spellbook-msw";
import { aScryfallCard } from "@/test/builders/scryfall";
import { CARDS_DECK, deckCardsDb } from "@/test/deck-cards-db-fake";
import { setupMsw } from "@/test/msw";
import { deckCard } from "@/test/playtest-db-fake";

const { auth, collection } = vi.hoisted(() => ({
  auth: vi.fn(),
  collection: vi.fn(),
}));
vi.mock(import("@/lib/auth/config"), () => ({ auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { deckCardsDb: db } = await import("@/test/deck-cards-db-fake");
  return stubPrisma(await importOriginal(), {
    ...db.prisma,
    collectionCard: { findMany: collection },
    cardCache: {
      findUnique: () => Promise.resolve(null),
      upsert: () => Promise.resolve({}),
      deleteMany: () => Promise.resolve({ count: 0 }),
      count: () => Promise.resolve(0),
    },
  });
});

import { POST } from "./route";

const COLLECTION_URL = "https://api.scryfall.com/cards/collection";
const scryfall = setupMsw(spellbookAnswers({ results: { included: [] } }));

const DRAW = "Draw three cards.";
const INSIGHT = aScryfallCard({
  id: "00000000-0000-4000-8000-000000000001",
  name: "Insight",
  type_line: "Sorcery",
  oracle_text: "Draw four cards.",
  cmc: 4,
  legalities: { commander: "legal" },
});

const deckRow = (name: string, overrides: object = {}) => ({
  ...deckCard(name),
  id: `row-${name}`,
  deckId: CARDS_DECK.id,
  ...overrides,
});
const BOSS = deckRow("Boss", { isCommander: true, category: "commander" });
const STUDY = deckRow("Study", {
  typeLine: "Enchantment",
  oracleText: DRAW,
  cmc: 3,
});

/** The player owns one copy of each card, and Scryfall knows them all. */
function owns(...cards: readonly ScryfallCard[]) {
  collection.mockResolvedValue(
    cards.map(({ id, name }) => ({ scryfallId: id, name, quantity: 1 }))
  );
  scryfall.use(
    http.post(COLLECTION_URL, () =>
      HttpResponse.json({ object: "list", not_found: [], data: cards })
    )
  );
}

const ask = (body: unknown = { cardId: STUDY.id }, deckId = CARDS_DECK.id) =>
  POST(
    new Request("http://localhost/", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: deckId }) }
  );

/** The limiter outlives a test, so each test is another player. */
let visit = 0;
let player = "";
const storedDeck = (cards = [BOSS, STUDY], overrides: object = {}) => {
  const deck = { ...CARDS_DECK, userId: player, targetBracket: 2 };
  deckCardsDb.reset(cards, { ...deck, ...overrides });
};

beforeEach(() => {
  visit += 1;
  vi.stubEnv("PLAYWRIGHT_TEST", "0");
  player = `substitute-player-${visit}`;
  auth.mockResolvedValue({ user: { id: player } });
  storedDeck();
  owns(INSIGHT);
});

describe("POST /api/decks/[id]/completion/substitute", () => {
  it("answers the owned cards that do the job, each with its reason, and writes nothing (1.3)", async () => {
    const before = deckCardsDb.cards();

    const response = await ask();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      kind: "proposed",
      deckVersion: 7,
      ruleVersion: 1,
      bracket: 2,
      missing: { manaValue: 3, jobs: [{ role: "cardDraw", line: DRAW }] },
      substitutes: [
        {
          scryfallId: INSIGHT.id,
          name: "Insight",
          typeLine: "Sorcery",
          manaValue: 4,
          availability: "ownedMayBeInAnotherDeck",
          sharedJobs: [{ role: "cardDraw", line: "Draw four cards." }],
        },
      ],
      combos: { state: "checked", heldBack: [] },
      drops: { shown: [], total: 0 },
      ownedCards: 1,
      ownedCardsRead: 1,
    });
    expect(deckCardsDb.cards()).toEqual(before);
    expect(collection).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { userId: player } })
    );
  });

  it("answers that the player owns the card already, whatever the printing", async () => {
    owns(aScryfallCard({ name: "Study" }), INSIGHT);

    expect(await (await ask()).json()).toEqual({ kind: "owned" });
  });

  it("does not count a row as owned while a copy lacks", async () => {
    storedDeck([BOSS, { ...STUDY, quantity: 2 }]);
    owns(aScryfallCard({ name: "Study" }), INSIGHT);

    expect(await (await ask()).json()).toMatchObject({ kind: "proposed" });
  });

  it("answers nothing owned for an empty collection", async () => {
    owns();

    expect(await (await ask()).json()).toMatchObject({
      substitutes: [],
      ownedCards: 0,
    });
  });

  it.each([
    ["an unknown row", STUDY, "gone"],
    ["the commander", STUDY, BOSS.id],
    ["a card in Considering", { ...STUDY, zone: "maybeboard" }, STUDY.id],
  ])("answers 404 for %s", async (_case, study, cardId) => {
    storedDeck([BOSS, study]);

    expect((await ask({ cardId })).status).toBe(404);
  });

  it("answers 422 for a deck of another format or without a commander", async () => {
    storedDeck(undefined, { format: "modern" });
    expect((await ask()).status).toBe(422);

    storedDeck([STUDY]);
    expect((await ask()).status).toBe(422);
  });

  it.each<[string, unknown]>([
    ["no JSON", "{"],
    ["no card", {}],
    ["an empty card id", { cardId: "" }],
    ["another field", { cardId: STUDY.id, pool: "owned" }],
  ])("answers 400 for a body with %s", async (_case, body) => {
    expect((await ask(body)).status).toBe(400);
  });

  it("answers 413 for a body past its limit", async () => {
    expect((await ask("x".repeat(2_000))).status).toBe(413);
  });

  it("answers 503 with the wait Scryfall asks for", async () => {
    scryfall.use(
      http.post(COLLECTION_URL, () =>
        HttpResponse.json({}, { status: 429, headers: { "Retry-After": "30" } })
      )
    );

    const response = await ask();

    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).not.toBeNull();
  });

  it("answers 429 past twelve questions a minute", async () => {
    const statuses: number[] = [];
    for (let asked = 0; asked < 13; asked += 1) {
      statuses.push((await ask()).status);
    }

    expect(statuses.filter((status) => status === 200)).toHaveLength(12);
    expect(statuses.at(-1)).toBe(429);
  });

  it("answers 401 signed out, 403 for another player's deck and 404 for no deck", async () => {
    auth.mockResolvedValue(null);
    expect((await ask()).status).toBe(401);

    auth.mockResolvedValue({ user: { id: "eve" } });
    expect((await ask()).status).toBe(403);
    expect((await ask(undefined, "gone")).status).toBe(404);
  });
});
