import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAuth, findUnique, findMany, count, create, update } = vi.hoisted(
  () => ({
    requireAuth: vi.fn(),
    count: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  })
);

vi.mock(import("@/lib/auth/helpers"), () => ({ requireAuth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    collectionCard: { findUnique, findMany, count, create, update },
  });
});
vi.mock(import("@/lib/logger"), () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { POST } from "./route";

/** A well-formed Scryfall printing id, the only kind the route stores. */
const SOL_RING_PRINTING = "00000000-0000-4000-8000-000000000001";

/**
 * A deck row id as Prisma's `cuid()` writes it. Until the added-row printing
 * fix, "Add to my collection" sent one as the printing of a card just added in
 * the builder.
 */
const DECK_ROW_ID = "clx9f2k3a0001qz8h7d6c5b4a";

function postCard({
  scryfallId = SOL_RING_PRINTING,
  quantity = 1,
  name = "Sol Ring",
  imageUri = "",
} = {}) {
  return new Request("http://localhost/api/collection", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      scryfallId,
      name,
      quantity,
      foil: false,
      imageUri,
    }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  requireAuth.mockResolvedValue({ session: { user: { id: "user-1" } } });
  // A collection far below the row cap unless a test says otherwise.
  count.mockResolvedValue(0);
});

describe("POST /api/collection", () => {
  it("creates a card that is not in the collection yet", async () => {
    findUnique.mockResolvedValue(null);
    create.mockResolvedValue({ id: "card-1", quantity: 1 });

    const response = await POST(postCard());

    expect(response.status).toBe(201);
    expect(create).toHaveBeenCalledOnce();
    expect(update).not.toHaveBeenCalled();
  });

  it("increments a printing that already exists", async () => {
    findUnique.mockResolvedValue({ id: "card-1", quantity: 2 });
    update.mockResolvedValue({ id: "card-1", quantity: 3 });

    const response = await POST(postCard());

    expect(response.status).toBe(200);
    expect(create).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({
      where: { id: "card-1" },
      data: { quantity: 3 },
    });
  });

  it("increments when create loses a unique-constraint race", async () => {
    findUnique.mockResolvedValue(null);
    create.mockRejectedValue(
      Object.assign(new Error("Unique constraint failed"), { code: "P2002" })
    );
    update.mockResolvedValue({ id: "card-1", quantity: 2 });

    const response = await POST(postCard());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: "card-1", quantity: 2 });
    expect(update).toHaveBeenCalledWith({
      where: {
        scryfallId_foil_userId: {
          scryfallId: SOL_RING_PRINTING,
          foil: false,
          userId: "user-1",
        },
      },
      data: { quantity: { increment: 1 } },
    });
  });

  it("still fails when create throws something other than a unique violation", async () => {
    findUnique.mockResolvedValue(null);
    create.mockRejectedValue(new Error("database down"));

    const response = await POST(postCard());

    expect(response.status).toBe(500);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("POST /api/collection: the printing a row is keyed on", () => {
  beforeEach(() => {
    // An empty collection that would accept any row it is handed.
    findUnique.mockResolvedValue(null);
    create.mockResolvedValue({ id: "card-1" });
  });

  it("refuses a deck row id as the printing and stores nothing", async () => {
    const response = await POST(postCard({ scryfallId: DECK_ROW_ID }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid input",
      details: ["Invalid Scryfall ID"],
    });
    expect(findUnique).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("refuses an empty printing id and stores nothing, as it always has (characterization)", async () => {
    const response = await POST(postCard({ scryfallId: "" }));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "Invalid input" });
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("stores a real Scryfall id exactly as sent (characterization)", async () => {
    const response = await POST(postCard({ scryfallId: SOL_RING_PRINTING }));

    expect(response.status).toBe(201);
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        scryfallId: SOL_RING_PRINTING,
        userId: "user-1",
      }),
    });
  });
});

describe("POST /api/collection: how large a row may be", () => {
  beforeEach(() => {
    // An empty collection that would accept any row it is handed.
    findUnique.mockResolvedValue(null);
    create.mockResolvedValue({ id: "card-1" });
  });

  it("refuses a card name longer than 200 characters and stores nothing", async () => {
    const response = await POST(postCard({ name: "n".repeat(201) }));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "Invalid input" });
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses an image address longer than 500 characters and stores nothing", async () => {
    const response = await POST(postCard({ imageUri: "u".repeat(501) }));

    expect(response.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses more copies than the quantity column can hold and stores nothing", async () => {
    const response = await POST(postCard({ quantity: 2_147_483_648 }));

    expect(response.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it("stores a name, an image address and a quantity that sit exactly at their limits", async () => {
    const atTheLimits = {
      name: "n".repeat(200),
      imageUri: "u".repeat(500),
      quantity: 2_147_483_647,
    };

    const response = await POST(postCard(atTheLimits));

    expect(response.status).toBe(201);
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining(atTheLimits),
    });
  });

  it("refuses copies that would take an owned printing past what the column can hold, and keeps its quantity", async () => {
    findUnique.mockResolvedValue({ id: "card-1", quantity: 2_147_483_647 });

    const response = await POST(postCard({ quantity: 1 }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid input",
      details: ["A collection row holds at most 2147483647 copies"],
    });
    expect(update).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("adds copies that bring an owned printing exactly to the limit", async () => {
    findUnique.mockResolvedValue({ id: "card-1", quantity: 2_147_483_646 });
    update.mockResolvedValue({ id: "card-1", quantity: 2_147_483_647 });

    const response = await POST(postCard({ quantity: 1 }));

    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith({
      where: { id: "card-1" },
      data: { quantity: 2_147_483_647 },
    });
  });

  it("refuses to add zero copies, as it always has (characterization)", async () => {
    const response = await POST(postCard({ quantity: 0 }));

    expect(response.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });
});

describe("POST /api/collection: how many rows one collection may hold", () => {
  it("refuses a new printing once the collection holds 50,000 rows, and stores nothing", async () => {
    findUnique.mockResolvedValue(null);
    count.mockResolvedValue(50_000);

    const response = await POST(postCard());

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid input",
      details: ["A collection holds at most 50000 rows"],
    });
    expect(count).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("stores the row that brings the collection exactly to 50,000 rows", async () => {
    findUnique.mockResolvedValue(null);
    count.mockResolvedValue(49_999);
    create.mockResolvedValue({ id: "card-50000" });

    const response = await POST(postCard());

    expect(response.status).toBe(201);
    expect(create).toHaveBeenCalledOnce();
  });

  it("still adds copies to a printing it holds when the collection is full", async () => {
    findUnique.mockResolvedValue({ id: "card-1", quantity: 2 });
    count.mockResolvedValue(50_000);
    update.mockResolvedValue({ id: "card-1", quantity: 3 });

    const response = await POST(postCard());

    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith({
      where: { id: "card-1" },
      data: { quantity: 3 },
    });
  });
});
