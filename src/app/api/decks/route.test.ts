import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { logger } from "@/lib/logger";
import {
  deckCardGroupByFake,
  storedHundredCardDeck,
} from "@/test/deck-card-group-by-fake";
import { deckCard, type FakeDeckCard } from "@/test/playtest-db-fake";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { PairingCard } from "@/lib/deck/partner-abilities";
import {
  ATRAXA,
  ATREUS,
  BJORNA,
  CECILY,
  CLARA_OSWALD,
  DONATELLO,
  ELLIE,
  JOEL,
  KRATOS,
  LEONARDO,
  PIR,
  RAISED_BY_GIANTS,
  SEFRIS,
  TENTH_DOCTOR,
  THRASIOS,
  TOOTHY,
  TYMNA,
  WILSON,
} from "@/lib/deck/fixtures/partner-cards";

const {
  mockFindMany,
  mockBuildFindMany,
  mockFindFirst,
  mockCount,
  mockCreate,
  mockUserFindUnique,
  mockUserUpsert,
  mockGroupBy,
} = vi.hoisted(() => ({
  mockFindMany: vi.fn(),
  mockBuildFindMany: vi.fn(),
  mockFindFirst: vi.fn(),
  mockCount: vi.fn(),
  mockCreate: vi.fn(),
  mockUserFindUnique: vi.fn(),
  mockUserUpsert: vi.fn(),
  mockGroupBy: vi.fn(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deck: {
      findMany: mockFindMany,
      findFirst: mockFindFirst,
      count: mockCount,
      create: mockCreate,
    },
    user: { findUnique: mockUserFindUnique, upsert: mockUserUpsert },
    deckCard: { groupBy: mockGroupBy },
    deckBuild: { findMany: mockBuildFindMany },
  });
});

const { mockAuth } = vi.hoisted(() => ({ mockAuth: vi.fn() }));
vi.mock(import("@/lib/auth/config"), () => ({ auth: mockAuth }));

const { mockGetCardCollection } = vi.hoisted(() => ({ mockGetCardCollection: vi.fn() }));
vi.mock(import("@/lib/scryfall/client"), () => ({ getCardCollection: mockGetCardCollection }));

import { GET, POST } from "./route";

const OWNER = "user-1";

/**
 * `requireAuth` resolves the session id against the database on every call -
 * it does not trust the JWT's id outright, because that id rides in a signed
 * cookie and outlives the row it points at. So `prisma.user.findUnique` is on
 * the path of every authenticated request here, and a mock that stubs only
 * `prisma.deck` makes each one throw before it reaches the route.
 */
function authed(): void {
  mockAuth.mockResolvedValue({ user: { id: OWNER, name: "Kael", email: "k@test.com" } });
  mockUserFindUnique.mockResolvedValue({
    id: OWNER,
    name: "Kael",
    email: "k@test.com",
    image: null,
  });
}

function unauthed(): void {
  mockAuth.mockResolvedValue(null);
}

function listRequest(query = ""): NextRequest {
  return new NextRequest(`http://localhost:3000/api/decks${query}`);
}

function createRequest(
  body: unknown,
  headers: Record<string, string> = {}
): Request {
  return new Request("http://localhost:3000/api/decks", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

/**
 * The deck collection endpoint.
 *
 * It had no test at all, which is what a coverage report excluding
 * `src/app/**` buys you. The assertions below are about the two things that
 * cannot be seen from a response body: which rows the query asks for, and
 * whether a rejected request still wrote something.
 */
describe("GET /api/decks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFindMany.mockResolvedValue([]);
    mockCount.mockResolvedValue(0);
  });

  it("records the successful listing status and duration without account data", async () => {
    authed();
    const log = vi.spyOn(logger, "info").mockImplementation(() => undefined);

    const response = await GET(listRequest());

    expect(response.status).toBe(200);
    expect(log).toHaveBeenCalledWith(
      "Deck list request completed",
      "GET /api/decks",
      { status: 200, durationMs: expect.any(Number) }
    );
    expect(JSON.stringify(log.mock.calls)).not.toContain(OWNER);
    log.mockRestore();
  });

  it("scopes the listing to the session's own user id", async () => {
    authed();

    await GET(listRequest());

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: OWNER } })
    );
    expect(mockCount).toHaveBeenCalledWith({ where: { userId: OWNER } });
  });

  /**
   * The scope comes from the session and nothing else. A `userId` in the query
   * string must not reach the query — that would turn a listing into "read any
   * account's decks", and the response would look perfectly normal.
   */
  it("ignores a userId supplied in the query string", async () => {
    authed();

    await GET(listRequest("?userId=someone-else"));

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: OWNER } })
    );
  });

  // Moving decks to a folder gives them all the same edit date, and PostgreSQL
  // returns tied rows in any order: a deck could be on two pages, or on none.
  it("orders decks edited at the same moment by id, so the pages never overlap", async () => {
    authed();

    await GET(listRequest("?page=1"));

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      })
    );
  });

  it("clamps an oversized page size to the maximum", async () => {
    authed();

    const response = await GET(listRequest("?limit=9999"));

    expect(mockFindMany).toHaveBeenCalledWith(expect.objectContaining({ take: 50 }));
    await expect(response.json()).resolves.toMatchObject({ limit: 50 });
  });

  it("floors a negative page rather than skipping backwards", async () => {
    authed();

    await GET(listRequest("?page=-5"));

    expect(mockFindMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 0 }));
  });

  it("falls back to the defaults when the parameters are not numbers", async () => {
    authed();

    await GET(listRequest("?page=abc&limit=xyz"));

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 20 })
    );
  });

  it("returns 401 and queries nothing when unauthenticated", async () => {
    unauthed();
    const log = vi.spyOn(logger, "info").mockImplementation(() => undefined);

    const response = await GET(listRequest());

    expect(response.status).toBe(401);
    expect(mockFindMany).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith("Deck list request completed", "GET /api/decks", { status: 401, durationMs: expect.any(Number) });
    log.mockRestore();
  });

  it("reports a query failure as a 500 without leaking the message", async () => {
    authed();
    const log = vi.spyOn(logger, "info").mockImplementation(() => undefined);
    mockFindMany.mockRejectedValueOnce(new Error("connect ECONNREFUSED 10.0.0.1:5432"));

    const response = await GET(listRequest());

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Failed to fetch decks" });
    expect(log).toHaveBeenCalledWith("Deck list request completed", "GET /api/decks", { status: 500, durationMs: expect.any(Number) });
    log.mockRestore();
  });
});

/**
 * The listing's card count, against the deck's stored rows.
 *
 * `_count.cards` counts rows, so a deck whose 30 Forests are one row of
 * quantity 30 read as 29 cards short of 100. `cardCopyCount` counts the copies
 * the editor counts (`countDeckCards`): every main-zone copy plus the
 * commander and the partner (CR 903.5a), never the sideboard, the maybeboard
 * or a companion.
 */
describe("GET /api/decks card copies", () => {
  /** @returns a stored row of `deckId` */
  function row(
    deckId: string,
    name: string,
    overrides: Partial<FakeDeckCard> = {}
  ): FakeDeckCard {
    return deckCard(name, { deckId, ...overrides });
  }

  /** @returns the deck as the listing's `findMany` reads it: command zone rows and the row count */
  function listedDeck(deckId: string, rows: readonly FakeDeckCard[]) {
    const deckRows = rows.filter((stored) => stored.deckId === deckId);
    return {
      id: deckId,
      name: deckId,
      userId: OWNER,
      cards: deckRows.filter(
        (stored) => stored.isCommander || stored.isPartner || stored.category === "companion"
      ),
      _count: { cards: deckRows.length },
    };
  }

  /** Answers the listing from `rows`, and returns the fake's call counter. */
  function storeRows(deckIds: readonly string[], rows: readonly FakeDeckCard[]) {
    const fake = deckCardGroupByFake(rows);
    mockGroupBy.mockImplementation(fake.groupBy);
    mockFindMany.mockResolvedValue(deckIds.map((deckId) => listedDeck(deckId, rows)));
    mockCount.mockResolvedValue(deckIds.length);
    return fake;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mockGroupBy.mockResolvedValue([]);
    mockBuildFindMany.mockResolvedValue([]);
    authed();
  });

  // A database without the builds' table must not take My Decks down (I-55 6.5).
  it("lists the decks without their builds when the builds cannot be read", async () => {
    storeRows(["deck-1"], storedHundredCardDeck("deck-1"));
    mockBuildFindMany.mockRejectedValue(new Error("no such table"));

    const response = await GET(listRequest());

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.decks[0]).toMatchObject({ id: "deck-1", cardCopyCount: 100 });
    expect(body.decks[0]).not.toHaveProperty("builds");
  });

  it("reads no card of the decks when none has a build besides the main one", async () => {
    storeRows(["deck-1"], storedHundredCardDeck("deck-1"));

    await GET(listRequest());

    expect(mockBuildFindMany).toHaveBeenCalledTimes(1);
    expect(mockFindMany).toHaveBeenCalledTimes(1);
  });

  it("lists a deck with one row of 30 Forests and 70 other cards as 100 cards", async () => {
    storeRows(["deck-1"], storedHundredCardDeck("deck-1"));

    const response = await GET(listRequest());

    const body = await response.json();
    expect(body.decks[0]).toMatchObject({ cardCopyCount: 100, _count: { cards: 74 } });
  });

  // Kinnan left the Game Changers on 2025-10-21.
  it("lists a commander with its status under today's Commander rules, not the one stored with it", async () => {
    const kinnan = row("deck-1", "Kinnan, Bonder Prodigy", {
      isCommander: true,
      isGameChanger: true,
    });
    storeRows([], []);
    mockFindMany.mockResolvedValue([
      { ...listedDeck("deck-1", [kinnan]), format: "commander" },
    ]);

    const response = await GET(listRequest());

    const body = await response.json();
    expect(body.decks[0].cards).toMatchObject([
      { name: "Kinnan, Bonder Prodigy", isGameChanger: false },
    ]);
  });

  // CR 702.124a: a partner is a second commander, so it counts like one.
  it("counts a partner as one card, as the editor counts it", async () => {
    storeRows(["deck-1"], [
      row("deck-1", "Thrasios, Triton Hero", { isCommander: true, isPartner: false, category: "commander" }),
      row("deck-1", "Tymna the Weaver", { isCommander: true, isPartner: true, category: "commander" }),
      row("deck-1", "Island", { quantity: 40 }),
      row("deck-1", "Plains", { quantity: 58 }),
    ]);

    const response = await GET(listRequest());

    const body = await response.json();
    expect(body.decks[0].cardCopyCount).toBe(100);
  });

  it("counts a deck with no card rows as 0 cards", async () => {
    storeRows(["deck-empty"], []);

    const response = await GET(listRequest());

    const body = await response.json();
    expect(body.decks[0].cardCopyCount).toBe(0);
  });

  it("reads the copies of a whole page in one grouped query, not one per deck", async () => {
    const deckIds = ["deck-1", "deck-2", "deck-3"];
    const rows = deckIds.flatMap(storedHundredCardDeck);
    const fake = storeRows(deckIds, rows);

    const response = await GET(listRequest());

    const body = await response.json();
    expect(body.decks.map((deck: { cardCopyCount: number }) => deck.cardCopyCount)).toEqual([100, 100, 100]);
    expect(fake.calls()).toBe(1);
    expect(mockGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { deckId: { in: deckIds } } })
    );
    // Queries per page: the decks, the total and the copies — 3, whatever the page size.
    expect(mockFindMany.mock.calls.length + mockCount.mock.calls.length + fake.calls()).toBe(3);
  });

  it("sends no grouped query for an empty page", async () => {
    storeRows([], []);

    const response = await GET(listRequest("?page=9"));

    await expect(response.json()).resolves.toMatchObject({ decks: [] });
    expect(mockGroupBy).not.toHaveBeenCalled();
  });
});

describe("POST /api/decks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCardCollection.mockResolvedValue({ data: [], not_found: [] });
    mockCreate.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: "deck-1", ...data, cards: [] })
    );
  });

  it("rejects different printings of the same Oracle card as commander and partner", async () => {
    authed();
    mockGetCardCollection.mockResolvedValueOnce({
      data: [
        { id: "printing-1", oracle_id: "oracle-1" },
        { id: "printing-2", oracle_id: "oracle-1" },
      ],
      not_found: [],
    });

    const response = await POST(createRequest({ name: "Duplicate Oracle pair", commanderId: "printing-1", partnerId: "printing-2" }));

    expect(response.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("rejects creating a deck with the same commander and partner card", async () => {
    authed();

    const response = await POST(createRequest({ name: "Duplicate pair", commanderId: "card-1", partnerId: "card-1" }));

    expect(response.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("rejects a whitespace-only partner id without creating a deck", async () => {
    authed();

    const response = await POST(createRequest({ name: "Invalid pair", commanderId: "card-1", partnerId: "   " }));

    expect(response.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("rejects a whitespace-only commander id without creating a deck", async () => {
    authed();

    const response = await POST(createRequest({ name: "Blank commander", commanderId: "  " }));

    expect(response.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("creates the deck against the session's user id", async () => {
    authed();

    const response = await POST(createRequest({ name: "Atraxa" }));

    expect(response.status).toBe(201);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ name: "Atraxa", userId: OWNER }),
      })
    );
  });

  it("applies the documented defaults", async () => {
    authed();

    await POST(createRequest({ name: "Atraxa" }));

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          format: "commander",
          targetBracket: 3,
          pairingType: "none",
          isAIGenerated: false,
        }),
      })
    );
  });

  it("creates a deck with Father & son pairing", async () => {
    authed();

    const response = await POST(createRequest({ name: "Family", pairingType: "father_son" }));

    expect(response.status).toBe(201);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ pairingType: "father_son" }) })
    );
  });

  /**
   * The name is rendered on the public deck page and in the shared view, so a
   * tag surviving here is stored XSS. It is stripped before the row is written,
   * not on the way out — a sanitiser on the read path only protects the readers
   * that remember to call it.
   */
  it("strips HTML tags from the name before storing it", async () => {
    authed();

    await POST(createRequest({ name: "<script>alert(1)</script>Atraxa" }));

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ name: "alert(1)Atraxa" }),
      })
    );
  });

  it("rejects a name that is nothing but markup", async () => {
    authed();

    const response = await POST(createRequest({ name: "<b></b>" }));

    expect(response.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("rejects an unknown format instead of storing it", async () => {
    authed();

    const response = await POST(createRequest({ name: "Atraxa", format: "peasant" }));

    expect(response.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("rejects a bracket outside 1-5", async () => {
    authed();

    const response = await POST(createRequest({ name: "Atraxa", targetBracket: 9 }));

    expect(response.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("returns 401 and writes nothing when unauthenticated", async () => {
    unauthed();

    const response = await POST(createRequest({ name: "Atraxa" }));

    expect(response.status).toBe(401);
    expect(mockCreate).not.toHaveBeenCalled();
  });
});

/**
 * A new deck's commander and partner pass the same pair rules as the
 * command-zone route (CR 702.124, CR 903.3): the refusal comes from
 * `commandPairRefusal`, with the cards as Scryfall answers for them.
 */
describe("POST /api/decks — commander pairing", () => {
  const COMMANDER_PRINTING = "11111111-1111-4111-8111-111111111111";
  const PARTNER_PRINTING = "22222222-2222-4222-8222-222222222222";

  /** One pair per partner ability `pairing.ts` handles, each with its CR rule. */
  const ALLOWED_PAIRS = [
    { rule: "702.124h, Partner", commander: TYMNA, partner: THRASIOS },
    { rule: "702.124j, Partner with", commander: PIR, partner: TOOTHY },
    { rule: "702.124i, Friends forever", commander: BJORNA, partner: CECILY },
    { rule: "702.124i, Survivors", commander: ELLIE, partner: JOEL },
    { rule: "702.124i, Father & son", commander: KRATOS, partner: ATREUS },
    {
      rule: "702.124i, Character select",
      commander: LEONARDO,
      partner: DONATELLO,
    },
    {
      rule: "702.124k, Choose a Background",
      commander: WILSON,
      partner: RAISED_BY_GIANTS,
    },
    {
      rule: "702.124k, a Background in the commander slot",
      commander: RAISED_BY_GIANTS,
      partner: WILSON,
    },
    {
      rule: "702.124m, Doctor's companion",
      commander: CLARA_OSWALD,
      partner: TENTH_DOCTOR,
    },
  ];

  /** A Scryfall printing of a pairing fixture, as its own Oracle card. */
  function printingOf(card: PairingCard, id: string): ScryfallCard {
    return aScryfallCard({
      id,
      oracle_id: `oracle-of-${id}`,
      name: card.name,
      type_line: card.typeLine,
      oracle_text: card.oracleText,
    });
  }

  /** Posts a new deck whose two command slots hold these cards. */
  function createWithPair(
    commander: PairingCard,
    partner: PairingCard
  ): Promise<Response> {
    mockGetCardCollection.mockResolvedValue({
      data: [
        printingOf(commander, COMMANDER_PRINTING),
        printingOf(partner, PARTNER_PRINTING),
      ],
      not_found: [],
    });
    return POST(
      createRequest({
        name: "Pair",
        commanderId: COMMANDER_PRINTING,
        commanderName: commander.name,
        partnerId: PARTNER_PRINTING,
      })
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
    authed();
    mockCreate.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: "deck-1", ...data, cards: [] })
    );
  });

  it("refuses two legends with no partner ability and creates no deck (CR 702.124)", async () => {
    const response = await createWithPair(ATRAXA, SEFRIS);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Commander and partner cannot share the command zone",
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it.each(ALLOWED_PAIRS)(
    "creates a deck whose pair is allowed by CR $rule",
    async ({ commander, partner }) => {
      const response = await createWithPair(commander, partner);

      expect(response.status).toBe(201);
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            commanderId: COMMANDER_PRINTING,
            partnerId: PARTNER_PRINTING,
          }),
        })
      );
    }
  );

  it("creates a deck with a commander only, without looking a pair up", async () => {
    const response = await POST(
      createRequest({ name: "Solo", commanderId: COMMANDER_PRINTING })
    );

    expect(response.status).toBe(201);
    expect(mockGetCardCollection).not.toHaveBeenCalled();
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          commanderId: COMMANDER_PRINTING,
          partnerId: null,
        }),
      })
    );
  });

  it("does not judge a pair whose printing Scryfall does not return, as the command-zone route does", async () => {
    mockGetCardCollection.mockResolvedValue({
      data: [printingOf(ATRAXA, COMMANDER_PRINTING)],
      not_found: [{ id: PARTNER_PRINTING }],
    });

    const response = await POST(
      createRequest({
        name: "Unknown partner",
        commanderId: COMMANDER_PRINTING,
        partnerId: PARTNER_PRINTING,
      })
    );

    expect(response.status).toBe(201);
    expect(mockCreate).toHaveBeenCalledOnce();
  });
});

/**
 * A guest's deck is saved to the new account in one request: the deck, its
 * command zone and every card. The request carries an `Idempotency-Key`, so a
 * double click, a retry or a reload mid-request returns the deck the first one
 * wrote instead of writing a second.
 */
describe("POST /api/decks with cards and an idempotency key", () => {
  const KEY = "guest-claim-0123456789abcdef";
  const SOL_RING = {
    scryfallId: "4cbc6901-6a4a-4d0a-83ea-7eefa3b35021",
    name: "Sol Ring",
    category: "ramp",
    quantity: 1,
    zone: "main",
  };
  const ATRAXA = {
    scryfallId: "d0d33d52-3d28-4635-b985-51e126289259",
    name: "Atraxa, Praetors' Voice",
    category: "commander",
    isCommander: true,
  };
  const EXISTING = {
    id: "deck-from-first-request",
    name: "Guest Deck",
    cards: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockFindFirst.mockResolvedValue(null);
    mockCreate.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: "deck-1", ...data, cards: [] })
    );
  });

  it("writes the deck and all its cards in one create", async () => {
    authed();

    const response = await POST(
      createRequest(
        {
          name: "Guest Deck",
          commanderId: ATRAXA.scryfallId,
          commanderName: ATRAXA.name,
          description: "Counters matter",
          tags: ["counters"],
          manualBracket: 2,
          cards: [ATRAXA, SOL_RING],
        },
        { "Idempotency-Key": KEY }
      )
    );

    expect(response.status).toBe(201);
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: OWNER,
          idempotencyKey: KEY,
          description: "Counters matter",
          tags: ["counters"],
          manualBracket: 2,
          cards: {
            create: [
              expect.objectContaining({ name: ATRAXA.name, isCommander: true }),
              expect.objectContaining({
                name: "Sol Ring",
                category: "ramp",
                zone: "main",
              }),
            ],
          },
        }),
      })
    );
  });

  it("keeps the theme a guest deck brings, trimmed and without unknown keys", async () => {
    authed();

    await POST(
      createRequest({
        name: "Guest Deck",
        cards: [SOL_RING],
        theme: {
          handles: [{ kind: "creatureType", value: " Dragon ", rank: 1 }],
          match: "any",
          countBasics: false,
        },
      })
    );

    expect(mockCreate.mock.calls[0][0].data.theme).toEqual({
      handles: [{ kind: "creatureType", value: "Dragon" }],
      match: "any",
      countBasics: false,
    });
  });

  it("creates the deck without its theme when the theme cannot be read", async () => {
    authed();

    const response = await POST(
      createRequest({
        name: "Guest Deck",
        cards: [SOL_RING],
        theme: { handles: [{ kind: "artist", value: "Guay" }], match: "any" },
      })
    );

    expect(response.status).toBe(201);
    expect(mockCreate.mock.calls[0][0].data.theme).toBeUndefined();
  });

  it("returns the deck an earlier request with the same key wrote, without writing", async () => {
    authed();
    mockFindFirst.mockResolvedValueOnce(EXISTING);

    const response = await POST(
      createRequest(
        { name: "Guest Deck", cards: [SOL_RING] },
        { "Idempotency-Key": KEY }
      )
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ id: EXISTING.id });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: OWNER, idempotencyKey: KEY } })
    );
  });

  it("returns the deck an earlier request with the same key wrote for an empty AI deck, as the wizard creates it", async () => {
    authed();
    mockFindFirst.mockResolvedValueOnce(EXISTING);

    const response = await POST(
      createRequest(
        { name: "AI Deck — Control", isAIGenerated: true },
        { "Idempotency-Key": "0b6c1a52-2f4e-4c1e-9a5d-6f1f3c2b7e90" }
      )
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ id: EXISTING.id });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("returns the winner's deck when a concurrent request with the same key wrote first", async () => {
    authed();
    mockFindFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(EXISTING);
    mockCreate.mockRejectedValueOnce(
      Object.assign(new Error("Unique constraint"), { code: "P2002" })
    );

    const response = await POST(
      createRequest(
        { name: "Guest Deck", cards: [SOL_RING] },
        { "Idempotency-Key": KEY }
      )
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ id: EXISTING.id });
  });

  it("rejects a malformed key without writing", async () => {
    authed();

    const response = await POST(
      createRequest({ name: "Guest Deck" }, { "Idempotency-Key": "short" })
    );

    expect(response.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("rejects an invalid card without writing the deck", async () => {
    authed();

    const response = await POST(
      createRequest({
        name: "Guest Deck",
        cards: [{ ...SOL_RING, scryfallId: "not-a-uuid" }],
      })
    );

    expect(response.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("rejects two commander rows without writing the deck", async () => {
    authed();

    const response = await POST(
      createRequest({
        name: "Guest Deck",
        cards: [ATRAXA, { ...SOL_RING, isCommander: true }],
      })
    );

    expect(response.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("still creates an empty deck, with no key, as before", async () => {
    authed();

    const response = await POST(createRequest({ name: "Atraxa" }));

    expect(response.status).toBe(201);
    expect(mockFindFirst).not.toHaveBeenCalled();
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          idempotencyKey: null,
          cards: { create: [] },
        }),
      })
    );
  });
});

/**
 * A created deck holds at most the copy limit, as the editor and the cards
 * route do: each row is clamped silently with the format and the command
 * zone the request itself names, so the rule reads no stored deck.
 */
describe("POST /api/decks with cards — copy limit", () => {
  const SOL_RING = {
    scryfallId: "4cbc6901-6a4a-4d0a-83ea-7eefa3b35021",
    name: "Sol Ring",
    typeLine: "Artifact",
    oracleText: "{T}: Add {C}{C}.",
    category: "ramp",
  };
  const FOREST = {
    scryfallId: "33333333-3333-4333-8333-333333333333",
    name: "Forest",
    typeLine: "Basic Land — Forest",
    category: "land",
  };
  const SEVEN_DWARVES = {
    scryfallId: "55555555-5555-4555-8555-555555555555",
    name: "Seven Dwarves",
    typeLine: "Creature — Dwarf",
    oracleText:
      "Seven Dwarves gets +1/+1 for each other creature named Seven Dwarves you control.\nA deck can have up to seven cards named Seven Dwarves.",
    category: "creature",
  };
  const LIGHTNING_BOLT = {
    scryfallId: "22222222-2222-4222-8222-222222222222",
    name: "Lightning Bolt",
    typeLine: "Instant",
    oracleText: "Lightning Bolt deals 3 damage to any target.",
    category: "removal",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    authed();
    // The created deck answers with the rows the create stored.
    mockCreate.mockImplementation(
      ({ data }: { data: { cards: { create: readonly object[] } } }) =>
        Promise.resolve({ id: "deck-1", ...data, cards: data.cards.create })
    );
  });

  /** The copies the create stored for `name`, one entry per row. */
  function createdCopies(name: string): readonly number[] {
    const stored: readonly { name: string; quantity: number }[] =
      mockCreate.mock.lastCall?.[0].data.cards.create ?? [];
    return stored
      .filter((card) => card.name === name)
      .map((card) => card.quantity);
  }

  it("stores one Sol Ring when a Commander deck is created with three", async () => {
    const response = await POST(
      createRequest({ name: "Atraxa", cards: [{ ...SOL_RING, quantity: 3 }] })
    );

    expect(response.status).toBe(201);
    expect(createdCopies("Sol Ring")).toEqual([1]);
    expect(await response.json()).toMatchObject({
      cards: [expect.objectContaining({ name: "Sol Ring", quantity: 1 })],
    });
  });

  it("keeps thirty Forests, a basic land, and stops Seven Dwarves at seven", async () => {
    await POST(
      createRequest({
        name: "Atraxa",
        cards: [
          { ...FOREST, quantity: 30 },
          { ...SEVEN_DWARVES, quantity: 9 },
        ],
      })
    );

    expect(createdCopies("Forest")).toEqual([30]);
    expect(createdCopies("Seven Dwarves")).toEqual([7]);
  });

  it("reads the format the request names: a Modern deck keeps four Lightning Bolts and stores no fifth in the sideboard (CR 100.2a)", async () => {
    await POST(
      createRequest({
        name: "Burn",
        format: "modern",
        cards: [
          { ...LIGHTNING_BOLT, quantity: 4 },
          { ...LIGHTNING_BOLT, quantity: 5, zone: "sideboard" },
        ],
      })
    );

    expect(createdCopies("Lightning Bolt")).toEqual([4]);
  });

  it("counts two printings together: three and three Lightning Bolts store as three and one", async () => {
    await POST(
      createRequest({
        name: "Burn",
        format: "modern",
        cards: [
          { ...LIGHTNING_BOLT, quantity: 3 },
          {
            ...LIGHTNING_BOLT,
            scryfallId: "77777777-7777-4777-8777-777777777777",
            quantity: 3,
          },
        ],
      })
    );

    expect(createdCopies("Lightning Bolt")).toEqual([3, 1]);
  });

  it("counts the commander first: its name in the 99 is not stored (CR 903.5b)", async () => {
    const atraxa = {
      scryfallId: "d0d33d52-3d28-4635-b985-51e126289259",
      name: "Atraxa, Praetors' Voice",
      typeLine: "Legendary Creature — Phyrexian Angel Horror",
      category: "creature",
    };
    await POST(
      createRequest({
        name: "Atraxa",
        cards: [atraxa, { ...atraxa, category: "commander", isCommander: true }],
      })
    );

    expect(createdCopies(atraxa.name)).toEqual([1]);
  });
});
