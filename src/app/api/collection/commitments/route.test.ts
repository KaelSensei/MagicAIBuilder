/**
 * I-16 slice 6: the commitment route reports free copies and refuses a
 * quantity that is not a copy count. It does not read the database in these
 * tests; the loader is a fake.
 */
import { NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";
import {
  commitmentsResponse,
  type CommitmentSourceRows,
} from "@/lib/collection/commitments-response";

const ROWS: CommitmentSourceRows = {
  decks: [
    {
      deckId: "deck-a",
      deckName: "Artifacts",
      scryfallId: "sol-ring",
      quantity: 2,
      zone: "main",
      isCommander: false,
      isPartner: false,
      category: "ramp",
    },
    {
      deckId: "deck-b",
      deckName: "Spells",
      scryfallId: "sol-ring",
      quantity: 1,
      zone: "sideboard",
      isCommander: false,
      isPartner: false,
      category: "ramp",
    },
  ],
  collection: [{ scryfallId: "sol-ring", quantity: 3 }],
};

describe("commitmentsResponse", () => {
  it("refuses a signed-out player before reading any row", async () => {
    const loadRows = vi.fn();
    const response = await commitmentsResponse(
      { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) },
      loadRows
    );
    expect(response.status).toBe(401);
    expect(loadRows).not.toHaveBeenCalled();
  });

  it("returns free copies and leaves a sideboard out of the committed count", async () => {
    const response = await commitmentsResponse(
      { session: { user: { id: "user-1" } } },
      async () => ROWS
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      printings: [
        {
          scryfallId: "sol-ring",
          owned: 3,
          committed: 2,
          free: 1,
          decks: [{ deckId: "deck-a", deckName: "Artifacts", quantity: 2 }],
        },
      ],
    });
  });

  it("refuses a quantity that is not a copy count and returns no partial index", async () => {
    const response = await commitmentsResponse(
      { session: { user: { id: "user-1" } } },
      async () => ({
        decks: [],
        collection: [{ scryfallId: "sol-ring", quantity: -1 }],
      })
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "commitments-unavailable" });
  });
});
