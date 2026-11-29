/**
 * I-16 slice 6: the Prisma adapter asks PostgreSQL for the given player's
 * rows only. The contract runner on a real database
 * (`prisma-commitment-rows.prisma.test.ts`) is opt-in, so this test pins
 * the two where-clauses on every run. The client is the app's, never
 * connected, behind `stubPrisma`: it answers the two reads and nothing else.
 */
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { stubPrisma } from "@/test/prisma-stub";

import { prismaCommitmentRows } from "./prisma-commitment-rows";

describe("prismaCommitmentRows", () => {
  it("reads deck rows and collection rows through the session player's id only", async () => {
    const findDeckRows = vi.fn().mockResolvedValue([]);
    const findOwnedRows = vi.fn().mockResolvedValue([]);
    const client = stubPrisma(
      { prisma },
      {
        deckCard: { findMany: findDeckRows },
        collectionCard: { findMany: findOwnedRows },
      }
    );

    await prismaCommitmentRows(client.prisma).rowsOf("player-a");

    expect(findDeckRows).toHaveBeenCalledWith(
      expect.objectContaining({ where: { deck: { userId: "player-a" } } })
    );
    expect(findOwnedRows).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "player-a" } })
    );
  });
});
