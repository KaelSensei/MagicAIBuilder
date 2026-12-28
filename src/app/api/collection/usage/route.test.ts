import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAuth, findCards, findDecks, findBuilds } = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findCards: vi.fn(),
  findDecks: vi.fn(),
  findBuilds: vi.fn(),
}));

vi.mock(import("@/lib/auth/helpers"), () => ({ requireAuth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deckCard: { findMany: findCards },
    deck: { findMany: findDecks },
    deckBuild: { findMany: findBuilds },
  });
});

import { GET } from "./route";

const request = (query = "scryfallId=printing-a") =>
  new Request(`http://localhost/api/collection/usage?${query}`);

beforeEach(() => {
  vi.clearAllMocks();
  requireAuth.mockResolvedValue({ session: { user: { id: "user-1" } } });
  findBuilds.mockResolvedValue([]);
  findCards.mockResolvedValue([
    { deckId: "deck-a", quantity: 1, zone: "main", deck: { name: "Artifacts" } },
    { deckId: "deck-a", quantity: 2, zone: "sideboard", deck: { name: "Artifacts" } },
    { deckId: "deck-b", quantity: 1, zone: "main", deck: { name: "Spells" } },
  ]);
});

describe("GET /api/collection/usage", () => {
  it("rejects anonymous requests before reading decks", async () => {
    requireAuth.mockResolvedValue({ error: new Response(null, { status: 401 }) });
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(findCards).not.toHaveBeenCalled();
  });

  it("rejects a missing printing ID", async () => {
    const response = await GET(request(""));
    expect(response.status).toBe(400);
    expect(findCards).not.toHaveBeenCalled();
  });

  it("lists only the user's deck rows for the exact printing", async () => {
    const response = await GET(request());
    expect(findCards.mock.calls[0][0].where).toEqual({
      scryfallId: "printing-a",
      deck: { userId: "user-1" },
    });
    expect(await response.json()).toEqual({ usages: [
      { deckId: "deck-a", deckName: "Artifacts", quantity: 1, zone: "main" },
      { deckId: "deck-a", deckName: "Artifacts", quantity: 2, zone: "sideboard" },
      { deckId: "deck-b", deckName: "Spells", quantity: 1, zone: "main" },
    ] });
  });

  it("counts a deck with builds from its lists, and leaves the others' rows as they are", async () => {
    const card = { scryfallId: "printing-a", quantity: 1, isCommander: false, isPartner: false, category: "ramp" };
    findBuilds
      .mockResolvedValueOnce([{ id: "paper", deckId: "deck-b", name: "Paper", changes: [] }])
      .mockResolvedValueOnce([{ id: "paper" }]);
    findDecks.mockResolvedValue([
      { id: "deck-b", name: "Spells", cards: [{ ...card, name: "Sol Ring", zone: "main" }] },
    ]);

    const response = await GET(request());

    expect(findDecks.mock.calls[0][0].where).toEqual({ userId: "user-1", id: { in: ["deck-b"] } });
    expect(await response.json()).toEqual({ usages: [
      { deckId: "deck-a", deckName: "Artifacts", quantity: 1, zone: "main" },
      { deckId: "deck-a", deckName: "Artifacts", quantity: 2, zone: "sideboard" },
      {
        deckId: "deck-b",
        deckName: "Spells",
        quantity: 2,
        zone: "main",
        builds: [{ id: "paper", name: "Paper", quantity: 1, assembledSeparately: true }],
      },
    ] });
  });
});
