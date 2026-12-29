/**
 * I-16 slice 6: the Prisma adapter asks PostgreSQL for the given player's
 * rows only, and hands each deck row on with its deck's name. The contract
 * runner on a real database (`prisma-commitment-rows.prisma.test.ts`) is
 * opt-in, so this test pins the two where-clauses and the row mapping on
 * every run. The client is the app's, never connected, behind `stubPrisma`:
 * it answers the two reads and nothing else, so a third read, for the builds of
 * a player who has none, throws.
 */
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { stubPrisma } from "@/test/prisma-stub";

import { prismaCommitmentRows } from "./prisma-commitment-rows";

/** Two Mind Stones in the main deck of "Artifacts", as the deck query selects them. */
const DECK = {
  id: "deck-a",
  name: "Artifacts",
  _count: { builds: 0 },
  cards: [
    {
      name: "Mind Stone",
      quantity: 2,
      zone: "main",
      isCommander: false,
      isPartner: false,
      category: "ramp",
      scryfallId: "mind-stone",
    },
  ],
};

/** Three owned Mind Stones, as the collection-row query selects them. */
const OWNED_ROW = { scryfallId: "mind-stone", quantity: 3 };

/** The app's client, answering the deck and collection-row reads with one row each. */
function clientAnsweringOneRowEach() {
  const findDecks = vi.fn().mockResolvedValue([DECK]);
  const findOwnedRows = vi.fn().mockResolvedValue([OWNED_ROW]);
  const client = stubPrisma(
    { prisma },
    {
      deck: { findMany: findDecks },
      collectionCard: { findMany: findOwnedRows },
    }
  );
  return { client, findDecks, findOwnedRows };
}

describe("prismaCommitmentRows", () => {
  it("reads deck rows and collection rows through the session player's id only", async () => {
    const { client, findDecks, findOwnedRows } = clientAnsweringOneRowEach();

    await prismaCommitmentRows(client.prisma).rowsOf("player-a");

    expect(findDecks).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "player-a" } })
    );
    expect(findOwnedRows).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "player-a" } })
    );
  });

  it("hands each deck row on with its deck's name, and the collection rows as read", async () => {
    const { client } = clientAnsweringOneRowEach();

    const rows = await prismaCommitmentRows(client.prisma).rowsOf("player-a");

    expect(rows).toEqual({
      decks: [
        {
          deckId: "deck-a",
          quantity: 2,
          zone: "main",
          isCommander: false,
          isPartner: false,
          category: "ramp",
          scryfallId: "mind-stone",
          deckName: "Artifacts",
        },
      ],
      collection: [{ scryfallId: "mind-stone", quantity: 3 }],
      withBuilds: [],
    });
  });

  it("reads the decks alone while the table of the builds does not exist", async () => {
    const { client, findDecks } = clientAnsweringOneRowEach();
    const { _count, ...deck } = DECK;
    findDecks
      .mockRejectedValueOnce({ code: "P2021" })
      .mockResolvedValue([deck]);

    const rows = await prismaCommitmentRows(client.prisma).rowsOf("player-a");

    expect(rows.decks).toHaveLength(1);
    expect(rows.withBuilds).toEqual([]);
  });

  it("fails when the decks cannot be read", async () => {
    const { client, findDecks } = clientAnsweringOneRowEach();
    findDecks.mockRejectedValue({ code: "P1001" });

    await expect(
      prismaCommitmentRows(client.prisma).rowsOf("player-a")
    ).rejects.toEqual({ code: "P1001" });
  });
});
