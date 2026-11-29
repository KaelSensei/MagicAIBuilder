/**
 * I-16 slice 6: a player's commitment index is built from their own rows
 * only. Sociable: the real use case and index on the in-memory commitment
 * rows (ADR 0005), whose contract proves it filters like PostgreSQL.
 */
import { describe, expect, it } from "vitest";

import { loadCommitmentIndex } from "./load-commitment-index";
import { aDeckRowSeed } from "./testing/commitment-rows-contract";
import { inMemoryCommitmentRows } from "./testing/in-memory-commitment-rows";

describe("loadCommitmentIndex", () => {
  it("never shows another player's decks or copies in a player's index (security rule 6)", async () => {
    const rows = inMemoryCommitmentRows();
    const playerId = await rows.seedPlayer();
    const otherId = await rows.seedPlayer();
    const mine = await rows.seedDeck({
      ownerId: playerId,
      name: "Artifacts",
      cards: [aDeckRowSeed({ quantity: 1 })],
    });
    await rows.seedDeck({
      ownerId: otherId,
      name: "Someone else's deck",
      cards: [aDeckRowSeed({ quantity: 1 })],
    });
    await rows.seedOwned({
      ownerId: playerId,
      scryfallId: "sol-ring",
      quantity: 2,
      foil: false,
    });
    await rows.seedOwned({
      ownerId: otherId,
      scryfallId: "sol-ring",
      quantity: 5,
      foil: false,
    });

    const index = await loadCommitmentIndex(rows.rows, playerId);

    expect(index).toEqual({
      kind: "indexed",
      printings: [
        {
          scryfallId: "sol-ring",
          owned: 2,
          committed: 1,
          free: 1,
          decks: [{ deckId: mine, deckName: "Artifacts", quantity: 1 }],
        },
      ],
    });
  });
});
