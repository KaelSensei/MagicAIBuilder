import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireDeckOwner, findManyIntent, upsertIntent, deleteIntent } = vi.hoisted(() => ({
  requireDeckOwner: vi.fn(),
  findManyIntent: vi.fn(),
  upsertIntent: vi.fn(),
  deleteIntent: vi.fn(),
}));

vi.mock(import("@/lib/auth/helpers"), () => ({ requireDeckOwner }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    acquisitionIntent: {
      findMany: findManyIntent,
      upsert: upsertIntent,
      delete: deleteIntent,
    },
  });
});

import { GET, PUT } from "./route";

const request = (body: unknown) =>
  new Request("http://localhost/api/decks/deck-1/acquisition-intent", {
    method: "PUT",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });

const params = { params: Promise.resolve({ id: "deck-1" }) };

/** A well-formed Scryfall printing id, the only kind the route stores. */
const PRINTING = "00000000-0000-4000-8000-000000000001";

beforeEach(() => {
  vi.clearAllMocks();
  requireDeckOwner.mockResolvedValue({ userId: "user-1", deck: { id: "deck-1", userId: "user-1" } });
  findManyIntent.mockResolvedValue([]);
  upsertIntent.mockResolvedValue({ mode: "proxy_now" });
  deleteIntent.mockResolvedValue({});
});

describe("PUT /api/decks/[id]/acquisition-intent", () => {
  it("persists proxy-now for the signed-in deck owner", async () => {
    const response = await PUT(request({ scryfallId: PRINTING, mode: "proxy_now" }), params);

    expect(response.status).toBe(200);
    expect(upsertIntent).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId_deckId_scryfallId: { userId: "user-1", deckId: "deck-1", scryfallId: PRINTING } },
      create: { userId: "user-1", deckId: "deck-1", scryfallId: PRINTING, mode: "proxy_now" },
    }));
  });

  it("removes the choice to restore the default buy-now state", async () => {
    const response = await PUT(request({ scryfallId: PRINTING, mode: "buy_now" }), params);

    expect(response.status).toBe(200);
    expect(deleteIntent).toHaveBeenCalledWith({
      where: { userId_deckId_scryfallId: { userId: "user-1", deckId: "deck-1", scryfallId: PRINTING } },
    });
  });

  it("refuses a deck row id as the printing and writes nothing", async () => {
    // A deck row id as Prisma's `cuid()` writes it. Until the added-row
    // printing fix, a shopping-list deferral sent one for a card just added.
    const response = await PUT(
      request({ scryfallId: "clx9f2k3a0001qz8h7d6c5b4a", mode: "buy_later" }),
      params
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid acquisition intent",
    });
    expect(upsertIntent).not.toHaveBeenCalled();
    expect(deleteIntent).not.toHaveBeenCalled();
  });

  it("refuses an empty printing id and writes nothing, as it always has (characterization)", async () => {
    const response = await PUT(
      request({ scryfallId: "", mode: "buy_later" }),
      params
    );

    expect(response.status).toBe(400);
    expect(upsertIntent).not.toHaveBeenCalled();
    expect(deleteIntent).not.toHaveBeenCalled();
  });

  it("stores the intention for a real Scryfall id exactly as sent (characterization)", async () => {
    const response = await PUT(
      request({ scryfallId: PRINTING, mode: "buy_later" }),
      params
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ mode: "buy_later" });
    expect(upsertIntent).toHaveBeenCalledWith({
      where: {
        userId_deckId_scryfallId: {
          userId: "user-1",
          deckId: "deck-1",
          scryfallId: PRINTING,
        },
      },
      create: {
        userId: "user-1",
        deckId: "deck-1",
        scryfallId: PRINTING,
        mode: "buy_later",
      },
      update: { mode: "buy_later" },
    });
  });

  it("rejects invalid intent modes without writing", async () => {
    const response = await PUT(request({ scryfallId: PRINTING, mode: "later" }), params);

    expect(response.status).toBe(400);
    expect(upsertIntent).not.toHaveBeenCalled();
    expect(deleteIntent).not.toHaveBeenCalled();
  });
});

describe("GET /api/decks/[id]/acquisition-intent", () => {
  it("returns a server error when ownership lookup fails", async () => {
    requireDeckOwner.mockRejectedValue(new Error("database unavailable"));

    const response = await GET(new Request("http://localhost/api/decks/deck-1/acquisition-intent"), params);

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Failed to load acquisition intents" });
  });
});
