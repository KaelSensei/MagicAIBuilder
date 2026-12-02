/**
 * I-16 slice 6: the Prisma adapter asks PostgreSQL for the given player's
 * rows only, and hands each deck row on with its deck's name. The contract
 * runner on a real database (`prisma-commitment-rows.prisma.test.ts`) is
 * opt-in, so this test pins the two where-clauses and the row mapping on
 * every run. The client is the app's, never connected, behind `stubPrisma`:
 * it answers the two reads and nothing else.
 */
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { stubPrisma } from "@/test/prisma-stub";

import { prismaCommitmentRows } from "./prisma-commitment-rows";

/** Two Mind Stones in the main deck of "Artifacts", as the deck-row query selects them. */
const DECK_ROW = {
  deckId: "deck-a",
  quantity: 2,
  zone: "main",
  isCommander: false,
  isPartner: false,
  category: "ramp",
  scryfallId: "mind-stone",
  deck: { name: "Artifacts" },
};

/** Three owned Mind Stones, as the collection-row query selects them. */
const OWNED_ROW = { scryfallId: "mind-stone", quantity: 3 };

/** The app's client, answering the deck-row and collection-row reads with one row each. */
function clientAnsweringOneRowEach() {
  const findDeckRows = vi.fn().mockResolvedValue([DECK_ROW]);
  const findOwnedRows = vi.fn().mockResolvedValue([OWNED_ROW]);
  const client = stubPrisma(
    { prisma },
    {
      deckCard: { findMany: findDeckRows },
      collectionCard: { findMany: findOwnedRows },
    }
  );
  return { client, findDeckRows, findOwnedRows };
}

describe("prismaCommitmentRows", () => {
  it("reads deck rows and collection rows through the session player's id only", async () => {
    const { client, findDeckRows, findOwnedRows } = clientAnsweringOneRowEach();

    await prismaCommitmentRows(client.prisma).rowsOf("player-a");

    expect(findDeckRows).toHaveBeenCalledWith(
      expect.objectContaining({ where: { deck: { userId: "player-a" } } })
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
    });
  });
});
