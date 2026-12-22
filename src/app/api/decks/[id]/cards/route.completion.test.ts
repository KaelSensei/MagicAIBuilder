/**
 * The cards route checks again what a completion adds (I-76 slice 8): `fromCompletion` marks the
 * write, and each card must still be owned, legal and within the bracket's limits beside the deck
 * and the cards before it. A write by hand carries no mark and stays the player's own choice.
 *
 * Sociable: the real route, rules and card reader. Prisma is the in-memory fake, and Scryfall is
 * served by MSW.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { CARDS_DECK, deckCardsDb } from "@/test/deck-cards-db-fake";
import { setupMsw } from "@/test/msw";
import { deckCard } from "@/test/playtest-db-fake";

const { mockAuth, collection } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  collection: vi.fn(),
}));
vi.mock(import("@/lib/auth/config"), () => ({ auth: mockAuth }));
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

import { PATCH, POST } from "./route";

const scryfall = setupMsw();
const BRACKET_3_DECK = { ...CARDS_DECK, targetBracket: 3 };

const aCard = (index: number, overrides: Partial<ScryfallCard> = {}) =>
  aScryfallCard({
    id: `00000000-0000-4000-8000-00000000000${index}`,
    name: `Card ${index}`,
    type_line: "Artifact",
    color_identity: [],
    legalities: { commander: "legal" },
    ...overrides,
  });
const STONE = aCard(1);
const SIGNET = aCard(2);
const RED = aCard(3, { color_identity: ["R"] });
const CHANGERS = [4, 5].map((index) => aCard(index, { game_changer: true }));
const ISLAND = aCard(6, { name: "Island", type_line: "Basic Land — Island" });
const EVERY_CARD = [STONE, SIGNET, RED, ...CHANGERS, ISLAND];

const rowOf = ({ id, name, type_line }: ScryfallCard, quantity = 1) => ({
  scryfallId: id,
  name,
  typeLine: type_line,
  quantity,
});

const request = (method: string, body: object) =>
  new Request(`http://localhost/api/decks/${CARDS_DECK.id}/cards`, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const params = () => ({ params: Promise.resolve({ id: CARDS_DECK.id }) });

/** Adds the cards in one write, as the page's button for the whole proposal does. */
const addAll = (
  cards: readonly ReturnType<typeof rowOf>[],
  marked: object = { fromCompletion: true }
) =>
  PATCH(
    request("PATCH", {
      removeCardIds: [],
      quantityChanges: [],
      addCards: cards,
      expectedVersion: 7,
      ...marked,
    }),
    params()
  );
const addOne = (
  card: ScryfallCard,
  marked: object = { fromCompletion: true }
) => POST(request("POST", { ...rowOf(card), ...marked }), params());

const storedNames = () => deckCardsDb.cards().map(({ name }) => name);

/** The player owns these cards, and Scryfall knows every one. */
function owns(cards: readonly ScryfallCard[]) {
  collection.mockImplementation(
    ({ where }: { where: { scryfallId: { in: readonly string[] } } }) =>
      Promise.resolve(
        cards
          .filter(({ id }) => where.scryfallId.in.includes(id))
          .map(({ id }) => ({ scryfallId: id }))
      )
  );
}

beforeEach(() => {
  mockAuth.mockReset();
  mockAuth.mockResolvedValue({ user: { id: CARDS_DECK.userId } });
  owns(EVERY_CARD);
  scryfall.use(
    http.post<never, { identifiers: { id: string }[] }>(
      "https://api.scryfall.com/cards/collection",
      async ({ request: asked }) => {
        const ids = (await asked.json()).identifiers.map(({ id }) => id);
        return HttpResponse.json({
          object: "list",
          not_found: [],
          data: EVERY_CARD.filter(({ id }) => ids.includes(id)),
        });
      }
    )
  );
  const changers = ["Changer A", "Changer B"].map((name) =>
    deckCard(name, { id: name, isGameChanger: true })
  );
  deckCardsDb.reset(
    [
      deckCard("Boss", {
        id: "boss",
        isCommander: true,
        category: "commander",
      }),
      ...changers,
    ],
    BRACKET_3_DECK
  );
});

const BEFORE = ["Boss", "Changer A", "Changer B"];

describe("a whole completion", () => {
  it("is stored when every card is still owned, legal and within the limits", async () => {
    const [changer] = CHANGERS;
    const response = await addAll(
      [STONE, SIGNET, ...(changer ? [changer] : [])].map((card) => rowOf(card))
    );

    expect(response.status).toBe(200);
    expect(storedNames()).toEqual([...BEFORE, "Card 1", "Card 2", "Card 4"]);
  });

  it.each([
    ["a card outside the deck's colours", [STONE, RED]],
    ["one Game Changer too many, counted card after card", CHANGERS],
    ["the same card twice", [STONE, STONE]],
  ])("is refused as a whole for %s", async (_case, cards) => {
    const response = await addAll(cards.map((card) => rowOf(card)));

    expect(response.status).toBe(422);
    expect(storedNames()).toEqual(BEFORE);
  });

  it("is refused for a card no longer in the player's own collection", async () => {
    owns([STONE]);

    const response = await addAll([rowOf(STONE), rowOf(SIGNET)]);

    expect(response.status).toBe(422);
    expect(storedNames()).toEqual(BEFORE);
    expect(collection).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: CARDS_DECK.userId }),
      })
    );
  });

  it("may bring basic lands the collection does not hold (6.2)", async () => {
    owns([STONE]);

    const response = await addAll([rowOf(STONE), rowOf(ISLAND, 12)]);

    expect(response.status).toBe(200);
    expect(storedNames()).toEqual([...BEFORE, "Card 1", "Island"]);
  });

  it("is not judged when the player edits the deck by hand", async () => {
    owns([]);

    const response = await addAll([rowOf(RED)], {});

    expect(response.status).toBe(200);
    expect(storedNames()).toEqual([...BEFORE, "Card 3"]);
  });
});

describe("one card of a completion", () => {
  it("is stored when it may still be proposed", async () => {
    const response = await addOne(STONE);

    expect(response.status).toBe(201);
    expect(storedNames()).toEqual([...BEFORE, "Card 1"]);
  });

  it("is refused when it no longer may", async () => {
    const response = await addOne(RED);

    expect(response.status).toBe(422);
    expect(storedNames()).toEqual(BEFORE);
  });

  it("is not judged when the player adds it by hand", async () => {
    expect((await addOne(RED, {})).status).toBe(201);
  });
});

// Last: a refusal keeps this runtime from asking Scryfall again for 30 seconds.
it("answers 424 and stores nothing when Scryfall gives no data to check with", async () => {
  scryfall.use(
    http.post("https://api.scryfall.com/cards/collection", () =>
      HttpResponse.json({ details: "Too many requests" }, { status: 429 })
    )
  );

  const response = await addAll([rowOf(STONE)]);

  expect(response.status).toBe(424);
  expect(storedNames()).toEqual(BEFORE);
});
