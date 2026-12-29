/**
 * I-16 slice 6: a player's commitment index is built from their own rows
 * only. Sociable: the real use case and index on the in-memory commitment
 * rows (ADR 0005), whose contract proves it filters like PostgreSQL.
 */
import { describe, expect, it } from "vitest";

import { buildCardOf, changesBetween } from "@/lib/deck/builds/build-rows";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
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

  it("commits what a deck's builds need: the most of one list, and a build assembled separately on top (I-55 8.1, 8.2)", async () => {
    const rows = inMemoryCommitmentRows();
    const playerId = await rows.seedPlayer();
    const deckId = await rows.seedDeck({
      ownerId: playerId,
      name: "Pod",
      cards: [aDeckRowSeed({ quantity: 1 })],
    });
    const ring = buildCardOf(
      newDeckCard("sol-ring", { scryfallId: "sol-ring" })
    );
    const wanting = (quantity: number) =>
      changesBetween([ring], [{ ...ring, quantity }]);
    await rows.seedBuild({
      deckId,
      name: "Three",
      assembledSeparately: false,
      changes: wanting(3),
    });
    const committed = async () => {
      const index = await loadCommitmentIndex(rows.rows, playerId);
      return index.kind === "indexed" ? index.printings : index;
    };
    const expected = (quantity: number) => [
      {
        scryfallId: "sol-ring",
        owned: 0,
        committed: quantity,
        free: 0,
        decks: [{ deckId, deckName: "Pod", quantity }],
      },
    ];
    expect(await committed()).toEqual(expected(3));

    await rows.seedBuild({
      deckId,
      name: "Paper",
      assembledSeparately: true,
      changes: wanting(2),
    });
    expect(await committed()).toEqual(expected(5));
  });
});
