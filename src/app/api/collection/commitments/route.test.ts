/**
 * I-16 slice 6: the commitment route reports free copies and refuses a
 * quantity that is not a copy count. It does not read the database in these
 * tests: the use case runs on the in-memory commitment rows (ADR 0005).
 */
import { NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { loadCommitmentIndex } from "@/lib/collection/load-commitment-index";
import {
  aDeckRowSeed,
  type CommitmentRowsHarness,
} from "@/lib/collection/testing/commitment-rows-contract";
import { inMemoryCommitmentRows } from "@/lib/collection/testing/in-memory-commitment-rows";
import {
  commitmentsResponse,
  type CommitmentAuth,
} from "./commitments-response";

/** @returns what `requireAuth` answers for a signed-in player */
function signedIn(userId: string): CommitmentAuth {
  return {
    session: {
      user: {
        id: userId,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        onboardingDone: true,
      },
    },
  };
}

/** @returns the use case wired to `rows`, as the route wires it to Prisma */
function indexReader(rows: CommitmentRowsHarness) {
  return (userId: string) => loadCommitmentIndex(rows.rows, userId);
}

describe("commitmentsResponse", () => {
  it("refuses a signed-out player before reading any row", async () => {
    const readIndex = vi.fn();
    const response = await commitmentsResponse(
      { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) },
      readIndex
    );
    expect(response.status).toBe(401);
    expect(readIndex).not.toHaveBeenCalled();
  });

  it("returns free copies and leaves a sideboard out of the committed count", async () => {
    const rows = inMemoryCommitmentRows();
    const playerId = await rows.seedPlayer();
    const artifacts = await rows.seedDeck({
      ownerId: playerId,
      name: "Artifacts",
      cards: [aDeckRowSeed()],
    });
    await rows.seedDeck({
      ownerId: playerId,
      name: "Spells",
      cards: [aDeckRowSeed({ zone: "sideboard", quantity: 1 })],
    });
    await rows.seedOwned({
      ownerId: playerId,
      scryfallId: "sol-ring",
      quantity: 3,
      foil: false,
    });

    const response = await commitmentsResponse(
      signedIn(playerId),
      indexReader(rows)
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      printings: [
        {
          scryfallId: "sol-ring",
          owned: 3,
          committed: 2,
          free: 1,
          decks: [{ deckId: artifacts, deckName: "Artifacts", quantity: 2 }],
        },
      ],
    });
  });

  it("answers with the signed-in player's rows and never another player's (security rule 6)", async () => {
    const rows = inMemoryCommitmentRows();
    const playerId = await rows.seedPlayer();
    const otherId = await rows.seedPlayer();
    await rows.seedDeck({
      ownerId: otherId,
      name: "Someone else's deck",
      cards: [aDeckRowSeed({ scryfallId: "mana-crypt" })],
    });
    await rows.seedOwned({
      ownerId: otherId,
      scryfallId: "mana-crypt",
      quantity: 1,
      foil: false,
    });

    const response = await commitmentsResponse(
      signedIn(playerId),
      indexReader(rows)
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ printings: [] });
  });

  it("refuses a quantity that is not a copy count and returns no partial index", async () => {
    const rows = inMemoryCommitmentRows();
    const playerId = await rows.seedPlayer();
    await rows.seedOwned({
      ownerId: playerId,
      scryfallId: "sol-ring",
      quantity: -1,
      foil: false,
    });

    const response = await commitmentsResponse(
      signedIn(playerId),
      indexReader(rows)
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "commitments-unavailable" });
  });
});
