// @vitest-environment node
/**
 * `GET /api/decks/rules-changes` (I-48 slice 5), sociable: the real route, session guard and rules.
 * The Auth.js session and the database are the two boundary fakes. The newest announcement this
 * build knows is the one of 2026-02-09, which made Farewell and Biorhythm Game Changers.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  findUser: vi.fn(),
  findCards: vi.fn(),
}));

vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    user: { findUnique: fake.findUser },
    deckCard: { findMany: fake.findCards },
  });
});

import { GET } from "./route";

function row(deckId: string, name: string, createdAt: string) {
  return {
    name,
    category: "other",
    deck: {
      id: deckId,
      name: `Deck ${deckId}`,
      createdAt: new Date(createdAt),
    },
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  fake.auth.mockResolvedValue({ user: { id: "player-1" } });
  fake.findUser.mockResolvedValue({ id: "player-1" });
  fake.findCards.mockResolvedValue([]);
});

describe("GET /api/decks/rules-changes", () => {
  it("counts the decks the newest announcement touched, each once, with its day", async () => {
    fake.findCards.mockResolvedValue([
      row("a", "Farewell", "2025-06-01T10:00:00Z"),
      row("a", "Biorhythm", "2025-06-01T10:00:00Z"),
      row("b", "Farewell", "2025-12-01T10:00:00Z"),
    ]);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      announcedOn: "2026-02-09",
      deckCount: 2,
    });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("reads only the caller's own Commander decks", async () => {
    await GET();

    expect(fake.findCards).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          deck: { userId: "player-1", format: "commander" },
        }),
      })
    );
  });

  it("refuses a signed-out visitor and reads no deck", async () => {
    fake.auth.mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(401);
    expect(fake.findCards).not.toHaveBeenCalled();
  });

  it("answers 500 when the decks cannot be read", async () => {
    fake.findCards.mockRejectedValue(new Error("offline"));

    expect((await GET()).status).toBe(500);
  });
});
