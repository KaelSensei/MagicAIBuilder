// @vitest-environment node
/**
 * `GET /api/decks/[id]/completion` (I-76 slice 5), sociable: the real route, reads, roles, rules and
 * engine. Only the database, the session and Scryfall are stood in for.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { FIND_MY_COMBOS_RECORDED } from "@/modules/combos/infrastructure/fixtures/find-my-combos-v1";
import { spellbookAnswers } from "@/modules/combos/testing/spellbook-msw";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";

const db = vi.hoisted(() => ({
  deckFindUnique: vi.fn(),
  collectionFindMany: vi.fn(),
  userFindUnique: vi.fn(),
}));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deck: { findUnique: db.deckFindUnique },
    collectionCard: { findMany: db.collectionFindMany },
    user: { findUnique: db.userFindUnique },
    cardCache: {
      findUnique: () => Promise.resolve(null),
      upsert: () => Promise.resolve({}),
      deleteMany: () => Promise.resolve({ count: 0 }),
      count: () => Promise.resolve(0),
    },
  });
});

const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock(import("@/lib/auth/config"), () => ({ auth }));

import { GET } from "./route";

const COLLECTION_URL = "https://api.scryfall.com/cards/collection";
const NO_COMBO = { results: { included: [] } };
const scryfall = setupMsw(spellbookAnswers(NO_COMBO));
/** Collection requests Scryfall answered in the current test. */
let requests = 0;

/** Each test is its own player, so the request budget of one never reaches another. */
let player = "";
let players = 0;

const idOf = (index: number) =>
  `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;

function aRampCard(index: number, overrides: Partial<ScryfallCard> = {}) {
  return aScryfallCard({
    id: idOf(index),
    name: `Stone ${String(index).padStart(4, "0")}`,
    type_line: "Artifact",
    oracle_text: "{T}: Add {C}.",
    mana_cost: "{3}",
    cmc: 3,
    legalities: { commander: "legal" },
    ...overrides,
  });
}

const row = (overrides: Record<string, unknown>) => ({
  id: "row",
  deckId: "deck-1",
  scryfallId: idOf(1),
  name: "Card",
  manaCost: "",
  cmc: 3,
  typeLine: "Creature",
  oracleText: "",
  power: null,
  toughness: null,
  colorIdentity: [],
  isGameChanger: false,
  isBanned: false,
  price: null,
  imageUri: "",
  artCropUri: "",
  category: "creature",
  quantity: 1,
  notes: null,
  zone: "main",
  isMaybeboard: false,
  isCommander: false,
  isPartner: false,
  ...overrides,
});

const COMMANDER = row({
  id: "c",
  name: "Boss",
  category: "commander",
  isCommander: true,
});
const LANDS = row({
  id: "l",
  name: "Wastes",
  typeLine: "Basic Land",
  category: "land",
  quantity: 36,
});

function storedDeck(
  cards: readonly unknown[] = [COMMANDER, LANDS],
  format = "commander"
) {
  db.deckFindUnique.mockImplementation(
    ({ select }: { select: Record<string, unknown> }) =>
      Promise.resolve(
        select.cards === undefined
          ? { id: "deck-1", userId: player }
          : {
              id: "deck-1",
              name: "Deck",
              format,
              targetBracket: 2,
              manualBracket: null,
              pairingType: "none",
              version: 7,
              createdAt: new Date(0),
              updatedAt: new Date(0),
              cards,
            }
      )
  );
}

/** The player owns one copy of each card, and Scryfall knows them all. */
function owns(cards: readonly ScryfallCard[]) {
  db.collectionFindMany.mockResolvedValue(
    cards.map(({ id, name }) => ({ scryfallId: id, name, quantity: 1 }))
  );
  scryfall.use(
    http.post<never, { identifiers: { id: string }[] }>(
      COLLECTION_URL,
      async ({ request }) => {
        requests += 1;
        const { identifiers } = await request.json();
        const asked = new Set(identifiers.map(({ id }) => id));
        return HttpResponse.json({
          object: "list",
          not_found: [],
          data: cards.filter(({ id }) => asked.has(id)),
        });
      }
    )
  );
}

const ask = () =>
  GET(new Request("http://localhost/api/decks/deck-1/completion"), {
    params: Promise.resolve({ id: "deck-1" }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  requests = 0;
  players += 1;
  player = `player-${players}`;
  const user = { id: player, name: "Player", email: "p@test.com" };
  auth.mockResolvedValue({ user });
  db.userFindUnique.mockResolvedValue({ ...user, image: null });
  storedDeck();
  owns([]);
});

describe("GET /api/decks/[id]/completion", () => {
  it("proposes owned cards for the jobs the deck lacks, each with its reason", async () => {
    owns([aRampCard(1), aRampCard(2)]);

    const response = await ask();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      deckName: "Deck",
      bracket: 2,
      openSlots: 63,
      landSlots: 0,
      slotsLeft: 61,
      figures: {
        before: { averageManaValue: 0, gameChangers: 0 },
        after: { averageManaValue: 3, gameChangers: 0 },
        gameChangerLimit: 0,
      },
      ownedCards: 2,
      ownedCardsRead: 2,
      lines: [
        {
          scryfallId: idOf(1),
          name: "Stone 0001",
          availability: "ownedMayBeInAnotherDeck",
          fills: [
            { role: "ramp", line: "{T}: Add {C}.", from: 0, min: 9, max: 13 },
          ],
        },
        { name: "Stone 0002", fills: [{ role: "ramp", from: 1 }] },
      ],
      shortfalls: expect.arrayContaining([
        { role: "ramp", missing: 7, because: "noCandidate" },
      ]),
    });
  });

  it("answers each slot's alternatives once, and what the page needs to count again (7.1)", async () => {
    owns(Array.from({ length: 11 }, (_, index) => aRampCard(index + 1)));

    const body = await (await ask()).json();

    // Nine rocks bring ramp to its minimum at Bracket 2; the two others are offered in every slot.
    expect(body.lines).toHaveLength(9);
    expect(body.lines[0]).toMatchObject({
      job: "ramp",
      jobs: [{ role: "ramp", line: "{T}: Add {C}." }],
      row: { name: "Stone 0001", cmc: 3, quantity: 1, zone: "main" },
      alternatives: [idOf(10), idOf(11)],
    });
    expect(body.lines[8].alternatives).toEqual([idOf(10), idOf(11)]);
    expect(body.alternativeCards).toMatchObject([
      { scryfallId: idOf(10), name: "Stone 0010", typeLine: "Artifact" },
      { scryfallId: idOf(11), name: "Stone 0011", manaValue: 3 },
    ]);
    expect(body.deck).toMatchObject({
      id: "deck-1",
      commander: { name: "Boss" },
      cards: [{ name: "Wastes", quantity: 36 }],
    });
  });

  it("answers the copies owned of the deck's cards and of the offered ones, and no other (7.4)", async () => {
    storedDeck([
      COMMANDER,
      LANDS,
      row({ id: "o", name: "Opt" }),
      row({ id: "d", name: "Duress" }),
    ]);
    // Ten rocks: nine fill the ramp slots and the last is their alternative.
    const rocks = Array.from({ length: 10 }, (_, index) =>
      aRampCard(index + 1)
    );
    owns([
      ...rocks,
      aScryfallCard({ id: idOf(20), name: "Grizzly Bears", oracle_text: "" }),
    ]);
    const rows = await db.collectionFindMany();
    db.collectionFindMany.mockResolvedValue([
      ...rows,
      { scryfallId: idOf(21), name: "Opt", quantity: 1 },
      { scryfallId: idOf(22), name: "Opt", quantity: 2 },
    ]);

    const body = await (await ask()).json();

    expect(body.ownedCopies).toEqual([
      { cardKey: "opt", owned: 3 },
      ...rocks.map(({ name }) => ({ cardKey: name.toLowerCase(), owned: 1 })),
    ]);
  });

  it("answers the basic lands that fill the land slots, with the figures behind them", async () => {
    storedDeck([
      { ...COMMANDER, manaCost: "{2}{W}{U}", colorIdentity: ["W", "U"] },
      row({
        id: "p",
        name: "Plains",
        typeLine: "Basic Land — Plains",
        category: "land",
        quantity: 30,
      }),
    ]);

    // The commander is gold: each colour wants 16 sources and one more (Karsten's 3C entry).
    expect(await (await ask()).json()).toMatchObject({
      ruleVersion: 5,
      landSlots: 6,
      basicLands: {
        split: "bySourceTargets",
        basics: [
          { name: "Plains", count: 0, target: 17, sources: 30 },
          { name: "Island", count: 6, target: 17, sources: 0 },
        ],
      },
    });
  });

  it("answers the deck's version and the main-deck row of each basic it gives, for the add of all at once", async () => {
    const basic = (id: string, name: string, overrides = {}) =>
      row({
        id,
        name,
        typeLine: `Basic Land — ${name}`,
        category: "land",
        ...overrides,
      });
    storedDeck([
      { ...COMMANDER, manaCost: "{2}{W}{U}", colorIdentity: ["W", "U"] },
      basic("w", "Plains", { quantity: 30 }),
      basic("side", "Island", { zone: "sideboard" }),
      basic("u1", "Island", { quantity: 2 }),
      basic("u2", "Island"),
    ]);

    const body = await (await ask()).json();

    expect(body.deckVersion).toBe(7);
    // Plains gets no basic here, so its row is not needed; the first of two Island rows is named.
    expect(body.heldBasics).toEqual([
      { cardId: "u1", name: "Island", quantity: 2 },
    ]);
  });

  it("keeps out the second piece of a two-card combo at Bracket 2, and names the first", async () => {
    storedDeck([COMMANDER, LANDS, row({ id: "o", name: "Thassa's Oracle" })]);
    owns([aRampCard(1, { name: "Demonic Consultation" }), aRampCard(2)]);
    scryfall.use(spellbookAnswers(FIND_MY_COMBOS_RECORDED));

    const body = await (await ask()).json();

    expect(body.lines.map(({ name }: { name: string }) => name)).toEqual([
      "Stone 0002",
    ]);
    expect(body.combos).toEqual({
      state: "checked",
      heldBack: [{ name: "Demonic Consultation", with: "Thassa's Oracle" }],
    });
    expect(body.drops.shown).toEqual([
      {
        scryfallId: expect.any(String),
        name: "Demonic Consultation",
        reason: { rule: "twoCardCombo", with: "Thassa's Oracle" },
      },
    ]);
  });

  it("still proposes when Commander Spellbook is down, and says combos were not checked", async () => {
    owns([aRampCard(31)]);
    scryfall.use(spellbookAnswers({}, { status: 500 }));

    const body = await (await ask()).json();

    expect(body.lines).toHaveLength(1);
    expect(body.combos).toEqual({ state: "notChecked", heldBack: [] });
  });

  it("reads only its owner's collection", async () => {
    await ask();

    expect(db.collectionFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: player } })
    );
  });

  it("puts the deck's own Considering cards first", async () => {
    storedDeck([
      COMMANDER,
      LANDS,
      row({ id: "m", name: "Stone 0009", zone: "maybeboard" }),
    ]);
    owns([aRampCard(1), aRampCard(9)]);

    const { lines } = await (await ask()).json();

    expect(lines[0]).toMatchObject({
      name: "Stone 0009",
      availability: "considering",
    });
  });

  it("reads 750 owned cards at most and says how many it read, the shortlist included", async () => {
    storedDeck([
      COMMANDER,
      LANDS,
      row({ id: "m", name: "Stone 0800", zone: "maybeboard" }),
    ]);
    owns(Array.from({ length: 800 }, (_, index) => aRampCard(index + 1)));

    const body = await (await ask()).json();

    expect(body).toMatchObject({ ownedCards: 800, ownedCardsRead: 750 });
    expect(body.lines[0].name).toBe("Stone 0800");
    expect(requests).toBe(10);
  });

  it.each([
    ["another format", () => storedDeck([COMMANDER], "modern"), "format"],
    ["no commander", () => storedDeck([LANDS]), "commander"],
  ])("answers 422 for a deck with %s", async (_case, arrange, word) => {
    arrange();

    const response = await ask();

    expect(response.status).toBe(422);
    expect((await response.json()).error.toLowerCase()).toContain(word);
  });

  it("allows six proposals a minute to one player", async () => {
    for (let asked = 0; asked < 6; asked += 1) {
      expect((await ask()).status).toBe(200);
    }

    expect((await ask()).status).toBe(429);
  });

  it("answers 500 when the database cannot be read", async () => {
    db.collectionFindMany.mockRejectedValue(new Error("connection lost"));

    expect((await ask()).status).toBe(500);
  });

  // Last: a refusal keeps this runtime from asking Scryfall again for 30 seconds.
  it("answers 503 with the wait when Scryfall refuses the read", async () => {
    owns([aRampCard(1)]);
    scryfall.use(
      http.post(COLLECTION_URL, () =>
        HttpResponse.json({ details: "Too many requests" }, { status: 429 })
      )
    );

    const response = await ask();

    expect(response.status).toBe(503);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});
