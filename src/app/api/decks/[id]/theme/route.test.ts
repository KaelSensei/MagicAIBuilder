/**
 * `PUT /api/decks/[id]/theme` (I-102 slice 2): who may write a deck's theme,
 * what is a theme, and what the deck holds afterwards. The route, its schema
 * and the deck repository run on the in-memory `Deck` table of
 * `@/test/deck-cards-db-fake`; a refused request must store nothing.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

import { CARDS_DECK, deckCardsDb } from "@/test/deck-cards-db-fake";

const { mockAuth } = vi.hoisted(() => ({ mockAuth: vi.fn() }));
vi.mock(import("@/lib/auth/config"), () => ({ auth: mockAuth }));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { deckCardsDb: db } = await import("@/test/deck-cards-db-fake");
  return stubPrisma(await importOriginal(), db.prisma);
});

import { PUT } from "./route";

const DRAGONS = {
  handles: [{ kind: "creatureType", value: "Dragon" }],
  match: "any",
  countBasics: false,
};

function putTheme(body: unknown, deckId = CARDS_DECK.id): Promise<Response> {
  return PUT(
    new Request(`http://localhost/api/decks/${deckId}/theme`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: deckId }) }
  );
}

beforeEach(() => {
  deckCardsDb.reset([]);
  mockAuth.mockResolvedValue({ user: { id: CARDS_DECK.userId } });
});

describe("PUT /api/decks/[id]/theme", () => {
  it("stores the owner's theme and answers it with the deck's next version", async () => {
    const response = await putTheme({
      theme: DRAGONS,
      expectedVersion: CARDS_DECK.version,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      theme: DRAGONS,
      version: CARDS_DECK.version + 1,
    });
    expect(deckCardsDb.deck()).toMatchObject({
      theme: DRAGONS,
      version: CARDS_DECK.version + 1,
    });
  });

  it("empties the column when the owner removes the theme", async () => {
    await putTheme({ theme: DRAGONS });
    const response = await putTheme({ theme: null });

    expect(await response.json()).toMatchObject({ theme: null });
    expect(deckCardsDb.deck()).toMatchObject({ theme: Prisma.DbNull });
  });

  it("answers 409 and keeps the stored theme when the deck changed since it was read", async () => {
    await putTheme({ theme: DRAGONS });
    const before = deckCardsDb.deck();

    const response = await putTheme({
      theme: { ...DRAGONS, match: "all" },
      expectedVersion: CARDS_DECK.version,
    });

    expect(response.status).toBe(409);
    expect(deckCardsDb.deck()).toEqual(before);
  });

  it.each([
    [
      "a blank handle",
      { theme: { ...DRAGONS, handles: [{ kind: "nameWord", value: " " }] } },
    ],
    [
      "a kind of a later version",
      { theme: { ...DRAGONS, handles: [{ kind: "artist", value: "Guay" }] } },
    ],
    ["a body without a theme", { expectedVersion: 7 }],
    [
      "a version that is not a number",
      { theme: DRAGONS, expectedVersion: "7" },
    ],
    ["a body that is not JSON", "{"],
  ])("refuses %s with 400 and stores nothing", async (_case, body) => {
    const response = await putTheme(body);

    expect(response.status).toBe(400);
    expect(deckCardsDb.deck()).toEqual(CARDS_DECK);
  });

  it.each([
    [401, "a signed-out visitor", null, CARDS_DECK.id],
    [403, "another player", { user: { id: "someone-else" } }, CARDS_DECK.id],
    [
      404,
      "the owner of a deck that is gone",
      { user: { id: CARDS_DECK.userId } },
      "gone",
    ],
  ])(
    "answers %i to %s and stores nothing",
    async (status, _who, session, deckId) => {
      mockAuth.mockResolvedValue(session);

      const response = await putTheme({ theme: DRAGONS }, deckId);

      expect(response.status).toBe(status);
      expect(deckCardsDb.deck()).toEqual(CARDS_DECK);
    }
  );

  it("answers 500 without the database's words when the write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    deckCardsDb.failNextDeckTouch();

    const response = await putTheme({ theme: DRAGONS });

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Failed to save the theme",
    });
    expect(deckCardsDb.deck()).toEqual(CARDS_DECK);
  });
});
