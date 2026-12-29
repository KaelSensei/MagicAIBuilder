import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireDeckOwner: vi.fn(),
  findSnapshot: vi.fn(),
  findDeck: vi.fn(),
  deleteMany: vi.fn(),
  createMany: vi.fn(),
  updateDeck: vi.fn(),
  claimDeck: vi.fn(),
}));

vi.mock(import("@/lib/auth/helpers"), () => ({
  requireDeckOwner: mocks.requireDeckOwner,
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { privateDeckTransaction } = await import("@/test/no-search-row");
  return stubPrisma(await importOriginal(), {
    deckSnapshot: { findFirst: mocks.findSnapshot },
    deck: { findUnique: mocks.findDeck },
    $transaction: privateDeckTransaction({
      deckCard: {
        deleteMany: mocks.deleteMany,
        createMany: mocks.createMany,
      },
      deck: { update: mocks.updateDeck, updateMany: mocks.claimDeck },
    }),
  });
});

import { POST } from "./route";

const params = {
  params: Promise.resolve({ id: "deck-1", snapshotId: "snap-1" }),
};

/**
 * A stored snapshot row. Only the fields the restore route reads are set.
 *
 * @param cardList - Serialized deck cards captured when the snapshot was saved.
 * @returns The snapshot record the route loads.
 */
function snapshotOf(cardList: readonly Record<string, unknown>[]) {
  return { id: "snap-1", deckId: "deck-1", cardList };
}

describe("POST /api/decks/[id]/snapshots/[snapshotId]/restore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireDeckOwner.mockResolvedValue({
      userId: "user-1",
      deck: { id: "deck-1", userId: "user-1" },
    });
    mocks.deleteMany.mockResolvedValue({ count: 1 });
    mocks.createMany.mockResolvedValue({ count: 1 });
    mocks.updateDeck.mockResolvedValue({ id: "deck-1" });
    mocks.findDeck.mockResolvedValue({ id: "deck-1", cards: [] });
  });

  it("answers 409 and writes nothing when the deck has changed since the version named", async () => {
    mocks.findSnapshot.mockResolvedValue(
      snapshotOf([{ scryfallId: "card-1", name: "Sol Ring" }])
    );
    mocks.claimDeck.mockResolvedValue({ count: 0 });

    const response = await POST(
      new Request("http://localhost/restore?expectedVersion=8", {
        method: "POST",
      }),
      params
    );

    expect(response.status).toBe(409);
    expect(mocks.claimDeck).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "deck-1", version: 8 } })
    );
    expect(mocks.deleteMany).not.toHaveBeenCalled();
    expect(mocks.createMany).not.toHaveBeenCalled();
    expect(mocks.updateDeck).not.toHaveBeenCalled();
  });

  it("answers 400 for a version that is not a whole number", async () => {
    const response = await POST(
      new Request("http://localhost/restore?expectedVersion=latest", {
        method: "POST",
      }),
      params
    );

    expect(response.status).toBe(400);
    expect(mocks.deleteMany).not.toHaveBeenCalled();
  });

  it("keeps the sideboard zone, notes, and power/toughness from the snapshot", async () => {
    mocks.findSnapshot.mockResolvedValue(
      snapshotOf([
        {
          scryfallId: "card-1",
          name: "Birds of Paradise",
          manaCost: "{G}",
          cmc: 1,
          typeLine: "Creature — Bird",
          oracleText: "Flying",
          colorIdentity: ["G"],
          isGameChanger: false,
          isBanned: false,
          price: 8,
          imageUri: "https://cards.scryfall.io/normal.jpg",
          artCropUri: "https://cards.scryfall.io/art.jpg",
          category: "ramp",
          quantity: 1,
          isCommander: false,
          isPartner: false,
          zone: "sideboard",
          notes: "flex mana dork",
          power: "0",
          toughness: "1",
        },
      ])
    );

    const response = await POST(new Request("http://localhost"), params);

    expect(response.status).toBe(200);
    expect(mocks.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          deckId: "deck-1",
          scryfallId: "card-1",
          name: "Birds of Paradise",
          zone: "sideboard",
          notes: "flex mana dork",
          power: "0",
          toughness: "1",
        }),
      ],
    });
  });

  it("writes the snapshot's commander and partner onto the deck in the restore transaction", async () => {
    mocks.findSnapshot.mockResolvedValue(
      snapshotOf([
        { scryfallId: "card-tymna", name: "Tymna the Weaver", isCommander: true },
        { scryfallId: "card-thrasios", name: "Thrasios, Triton Hero", isPartner: true },
      ])
    );

    const response = await POST(new Request("http://localhost"), params);

    expect(response.status).toBe(200);
    expect(mocks.updateDeck).toHaveBeenCalledWith({
      where: { id: "deck-1" },
      data: {
        commanderId: "card-tymna",
        commanderName: "Tymna the Weaver",
        partnerId: "card-thrasios",
        version: { increment: 1 },
        updatedAt: expect.any(Date),
      },
    });
  });

  it("writes the snapshot's companion onto the deck in the restore transaction", async () => {
    mocks.findSnapshot.mockResolvedValue(
      snapshotOf([
        {
          scryfallId: "card-tymna",
          name: "Tymna the Weaver",
          category: "commander",
          isCommander: true,
        },
        {
          scryfallId: "card-lurrus",
          name: "Lurrus of the Dream-Den",
          category: "companion",
        },
      ])
    );

    const response = await POST(new Request("http://localhost"), params);

    expect(response.status).toBe(200);
    expect(mocks.updateDeck).toHaveBeenCalledWith({
      where: { id: "deck-1" },
      data: {
        commanderId: "card-tymna",
        commanderName: "Tymna the Weaver",
        partnerId: null,
        companionId: "card-lurrus",
        version: { increment: 1 },
        updatedAt: expect.any(Date),
      },
    });
  });
});
