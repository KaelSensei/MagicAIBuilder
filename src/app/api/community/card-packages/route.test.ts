import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreate, mockFindMany, mockRequireAuth } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockFindMany: vi.fn(),
  mockRequireAuth: vi.fn(),
}));

vi.mock(import("@/lib/auth/helpers"), () => ({ requireAuth: mockRequireAuth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    cardPackage: { create: mockCreate, findMany: mockFindMany },
  });
});

import { GET, POST } from "./route";
import { answerPastTheLimit } from "@/test/route-budget";

/** A well-formed Scryfall printing id, the only kind a package card stores. */
const COUNTERSPELL_PRINTING = "00000000-0000-4000-8000-000000000001";

const postRequest = (body: unknown) =>
  new Request("http://localhost/api/community/card-packages", {
    method: "POST",
    body: JSON.stringify(body),
  });

describe("/api/community/card-packages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAuth.mockResolvedValue({ session: { user: { id: "author-1" } } });
  });

  it("lists only published packages with author attribution", async () => {
    mockFindMany.mockResolvedValue([]);

    const response = await GET(new Request("http://localhost/api/community/card-packages"));

    expect(response.status).toBe(200);
    expect(mockFindMany).toHaveBeenCalledWith({
      where: { isPublic: true, moderationState: "visible" },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true,
        name: true,
        description: true,
        category: true,
        isPublic: true,
        updatedAt: true,
        moderationState: true,
        author: { select: { name: true, username: true, moderationState: true } },
        cards: {
          orderBy: { name: "asc" },
          select: {
            scryfallId: true,
            name: true,
            quantity: true,
            colorIdentity: true,
            isBanned: true,
            isBasicLand: true,
            imageUri: true,
          },
        },
      },
    });
  });

  it("lists private packages only for their signed-in owner", async () => {
    const stored = { id: "private-1", isPublic: false };
    const ana = { username: "ana", name: "Ana" };
    mockFindMany.mockResolvedValue([
      { ...stored, moderationState: "visible", author: { ...ana, moderationState: "visible" } },
    ]);

    const response = await GET(new Request("http://localhost/api/community/card-packages?scope=mine"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{ ...stored, isHidden: false, author: ana }]);
    expect(mockFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { authorId: "author-1" },
    }));
  });

  it("requires authentication before listing owned packages", async () => {
    mockRequireAuth.mockResolvedValue({ error: new Response(null, { status: 401 }) });

    const response = await GET(new Request("http://localhost/api/community/card-packages?scope=mine"));

    expect(response.status).toBe(401);
    expect(mockFindMany).not.toHaveBeenCalled();
  });

  it("creates an attributed package and combines duplicate cards", async () => {
    mockCreate.mockResolvedValue({ id: "package-1" });

    const response = await POST(
      postRequest({
        name: "  Blue interaction  ",
        description: "  Stack essentials  ",
        category: "interaction",
        isPublic: true,
        cards: [
          { scryfallId: COUNTERSPELL_PRINTING, name: "Counterspell", quantity: 1, colorIdentity: ["U"] },
          { scryfallId: COUNTERSPELL_PRINTING, name: "Counterspell", quantity: 2, colorIdentity: ["U"] },
        ],
      })
    );

    expect(response.status).toBe(201);
    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        authorId: "author-1",
        name: "Blue interaction",
        description: "Stack essentials",
        category: "interaction",
        isPublic: true,
        cards: {
          create: [
            {
              scryfallId: COUNTERSPELL_PRINTING,
              name: "Counterspell",
              quantity: 3,
              colorIdentity: ["U"],
              isBanned: false,
              isBasicLand: false,
              imageUri: "",
            },
          ],
        },
      },
      select: { id: true, name: true, category: true, isPublic: true, createdAt: true },
    });
  });

  it("refuses a package whose card names a deck row id as its printing, and creates nothing", async () => {
    const response = await POST(
      postRequest({
        name: "Blue interaction",
        category: "interaction",
        cards: [
          {
            scryfallId: COUNTERSPELL_PRINTING,
            name: "Counterspell",
            quantity: 1,
            colorIdentity: ["U"],
          },
          // A deck row id as Prisma's `cuid()` writes it, not a printing.
          {
            scryfallId: "clx9f2k3a0001qz8h7d6c5b4a",
            name: "Negate",
            quantity: 1,
            colorIdentity: ["U"],
          },
        ],
      })
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid card package" });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("refuses a card with an empty printing id and creates nothing, as it always has (characterization)", async () => {
    const response = await POST(
      postRequest({
        name: "Blue interaction",
        category: "interaction",
        cards: [
          {
            scryfallId: "",
            name: "Counterspell",
            quantity: 1,
            colorIdentity: ["U"],
          },
        ],
      })
    );

    expect(response.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("rejects an empty card package", async () => {
    const response = await POST(
      postRequest({ name: "Empty", category: "other", isPublic: false, cards: [] })
    );

    expect(response.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("refuses a player who publishes package after package", async () => {
    mockRequireAuth.mockResolvedValue({ session: { user: { id: "flooding" } } });

    const refused = await answerPastTheLimit("community/card-packages", () => POST(postRequest({})));

    expect(refused.status).toBe(429);
    expect(Number(refused.retryAfter)).toBeGreaterThan(0);
  });
});
