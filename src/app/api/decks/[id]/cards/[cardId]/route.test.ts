/**
 * PATCH /api/decks/[id]/cards/[cardId]: the single-row edit route.
 *
 * Prisma is replaced by a one-row fake, so a test can read back what the
 * route stored, not only what it asked Prisma to write.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  findFirst: vi.fn(),
  updateCard: vi.fn(),
  claimDeckVersion: vi.fn(),
}));

vi.mock(import("@/lib/auth/config"), () => ({ auth: mocks.auth }));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { privateDeckTransaction } = await import("@/test/no-search-row");
  const deckCard = { findFirst: mocks.findFirst, update: mocks.updateCard };
  // One lookup answers both reads of the deck: the owner check, which also
  // reads the copy limit's format and command zone, and the deck repository,
  // which claims the deck's next version and reads it back in the card's
  // transaction (lib/deck/deck-repository.ts).
  const deck = {
    updateMany: mocks.claimDeckVersion,
    findUnique: async () => ({
      version: 1,
      userId: "user-1",
      format: "commander",
      cards: [],
    }),
  };
  // The session check reads the signed-in user's row.
  const user = {
    findUnique: async ({ where }: { where: { id: string } }) => ({
      id: where.id,
      name: null,
      email: null,
      image: null,
    }),
  };
  return stubPrisma(await importOriginal(), {
    deckCard,
    deck,
    user,
    // Here the transaction runs on the same mocks; route.atomic.test.ts and
    // route.version.test.ts check what a failure or a stale version stores.
    $transaction: privateDeckTransaction({ deck, deckCard }),
  });
});

import { PATCH } from "./route";

const params = { params: Promise.resolve({ id: "deck-1", cardId: "card-1" }) };

/** A deck row as the database holds it; `notes` and `price` are the columns these tests read back. */
interface StoredCardRow {
  readonly id: string;
  readonly deckId: string;
  readonly notes: string | null;
  readonly price?: number | null;
  readonly priceEur?: number | null;
}

/** The printing fields of a printing swap's body. */
const SWAPPED_PRINTING = {
  scryfallId: "123e4567-e89b-12d3-a456-426614174000",
  imageUri: "https://cards.example/normal.jpg",
  artCropUri: "https://cards.example/art.jpg",
};

/** Makes the Prisma update mock merge its data into one stored row and return it. */
function storeOneRow(initial: StoredCardRow): () => StoredCardRow {
  let row = initial;
  mocks.updateCard.mockImplementation(
    async ({ data }: { data: Partial<StoredCardRow> }) => {
      row = { ...row, ...data };
      return row;
    }
  );
  return () => row;
}

function patchRequest(body: unknown): Request {
  return new Request("http://localhost/api/decks/deck-1/cards/card-1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("PATCH /api/decks/[id]/cards/[cardId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
    mocks.findFirst.mockResolvedValue({ id: "card-1", deckId: "deck-1" });
    mocks.updateCard.mockResolvedValue({ id: "card-1" });
    mocks.claimDeckVersion.mockResolvedValue({ count: 1 });
  });

  it("updates printing fields without replacing the deck card", async () => {
    const request = new Request("http://localhost/api/decks/deck-1/cards/card-1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scryfallId: "123e4567-e89b-12d3-a456-426614174000",
        imageUri: "https://cards.example/normal.jpg",
        artCropUri: "https://cards.example/art.jpg",
      }),
    });

    const response = await PATCH(request, params);

    expect(response.status).toBe(200);
    expect(mocks.updateCard).toHaveBeenCalledWith({
      where: { id: "card-1", deckId: "deck-1" },
      data: {
        scryfallId: "123e4567-e89b-12d3-a456-426614174000",
        imageUri: "https://cards.example/normal.jpg",
        artCropUri: "https://cards.example/art.jpg",
        // I-57 2.4: a tab older than the column names no reason for the new printing.
        printingSource: "legacy",
        // I-96: nor its euros, and those of the printing it leaves are not its own.
        priceEur: null,
      },
    });
  });

  it("stores why the row takes its new printing", async () => {
    await PATCH(
      patchRequest({
        ...SWAPPED_PRINTING,
        priceEur: 0.9,
        printingSource: "explicit",
      }),
      params
    );

    expect(mocks.updateCard).toHaveBeenCalledWith({
      where: { id: "card-1", deckId: "deck-1" },
      data: { ...SWAPPED_PRINTING, priceEur: 0.9, printingSource: "explicit" },
    });
  });

  it("keeps the row's reason when its printing does not change", async () => {
    await PATCH(patchRequest({ category: "ramp" }), params);

    expect(mocks.updateCard).toHaveBeenCalledWith({
      where: { id: "card-1", deckId: "deck-1" },
      data: { category: "ramp" },
    });
  });

  // I-57 defect 2: a swap kept the previous printing's price.
  it("stores the new printing's price with its printing fields", async () => {
    const storedRow = storeOneRow({
      id: "card-1",
      deckId: "deck-1",
      notes: null,
      price: 2.5,
    });

    const response = await PATCH(
      patchRequest({ ...SWAPPED_PRINTING, price: 4.99 }),
      params
    );

    expect(response.status).toBe(200);
    expect(storedRow().price).toBe(4.99);
  });

  // I-96 slice 4
  it("leaves no euros of the previous printing when the new one is sent without any", async () => {
    const storedRow = storeOneRow({
      id: "card-1",
      deckId: "deck-1",
      notes: null,
      price: 2.5,
      priceEur: 2.1,
    });

    await PATCH(patchRequest({ ...SWAPPED_PRINTING, price: 4.99 }), params);

    expect(storedRow()).toMatchObject({ price: 4.99, priceEur: null });
  });

  it.each([-1, 100_001])(
    "refuses a price of %d, outside what an added card may carry, and writes nothing",
    async (price) => {
      const response = await PATCH(
        patchRequest({ ...SWAPPED_PRINTING, price }),
        params
      );

      expect(response.status).toBe(400);
      expect(mocks.updateCard).not.toHaveBeenCalled();
    }
  );

  it("persists a valid card quantity", async () => {
    // A basic land: the copy limit lets a Commander deck hold any number.
    mocks.findFirst.mockResolvedValue({
      id: "card-1",
      deckId: "deck-1",
      name: "Forest",
      typeLine: "Basic Land — Forest",
      oracleText: "",
      // The columns the copy count reads, as every stored row holds them.
      zone: "main",
      quantity: 1,
      isCommander: false,
      isPartner: false,
      category: "land",
    });
    const request = new Request("http://localhost/api/decks/deck-1/cards/card-1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity: 3 }),
    });

    const response = await PATCH(request, params);

    expect(response.status).toBe(200);
    expect(mocks.updateCard).toHaveBeenCalledWith({
      where: { id: "card-1", deckId: "deck-1" },
      data: { quantity: 3 },
    });
  });

  it("saves a card note and returns the stored row", async () => {
    const storedRow = storeOneRow({
      id: "card-1",
      deckId: "deck-1",
      notes: null,
    });

    const response = await PATCH(
      patchRequest({ notes: "Keep for creature-heavy pods" }),
      params
    );

    expect(response.status).toBe(200);
    expect(storedRow().notes).toBe("Keep for creature-heavy pods");
    await expect(response.json()).resolves.toMatchObject({
      id: "card-1",
      notes: "Keep for creature-heavy pods",
    });
  });

  it("clears a card note when notes is null", async () => {
    const storedRow = storeOneRow({
      id: "card-1",
      deckId: "deck-1",
      notes: "Old note",
    });

    const response = await PATCH(patchRequest({ notes: null }), params);

    expect(response.status).toBe(200);
    expect(storedRow().notes).toBeNull();
    await expect(response.json()).resolves.toMatchObject({
      id: "card-1",
      notes: null,
    });
  });

  it("rejects a note longer than the editor allows and writes nothing", async () => {
    const response = await PATCH(
      patchRequest({ notes: "x".repeat(1001) }),
      params
    );

    expect(response.status).toBe(400);
    expect(mocks.updateCard).not.toHaveBeenCalled();
  });
});
