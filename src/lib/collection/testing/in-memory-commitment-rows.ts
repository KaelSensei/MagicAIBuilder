/**
 * An in-memory `CommitmentRowRepository` for tests (ADR 0005: owned ports get
 * a hand-written fake that passes the port's contract suite).
 *
 * It keeps seeded decks and owned rows in lists, each with its owner, and
 * answers with the owner filter the Prisma adapter asks PostgreSQL for.
 * Contract: `commitment-rows-contract.ts`.
 *
 * @module collection/testing/in-memory-commitment-rows
 */
import type {
  CommitmentCollectionRow,
  CommitmentDeckRow,
} from "@/lib/collection/commitment-index";
import type { CommitmentRowRepository } from "@/lib/collection/load-commitment-index";

import type {
  CommitmentRowsHarness,
  OwnedSeed,
} from "./commitment-rows-contract";

/** The fake, with the seeding its tests and the contract use. */
export type InMemoryCommitmentRows = CommitmentRowsHarness;

/** A stored deck row, with the owner of its deck. */
interface StoredDeckRow {
  readonly ownerId: string;
  readonly row: CommitmentDeckRow;
}

/** @returns the owned row as the port answers it, without its owner or finish */
function ownedRow({
  scryfallId,
  quantity,
}: OwnedSeed): CommitmentCollectionRow {
  return { scryfallId, quantity };
}

/** @returns a new, empty fake */
export function inMemoryCommitmentRows(): InMemoryCommitmentRows {
  const deckRows: StoredDeckRow[] = [];
  const owned: OwnedSeed[] = [];
  let players = 0;
  let decks = 0;

  const rows: CommitmentRowRepository = {
    rowsOf: (userId) =>
      Promise.resolve({
        decks: deckRows
          .filter((stored) => stored.ownerId === userId)
          .map((stored) => stored.row),
        collection: owned
          .filter((seed) => seed.ownerId === userId)
          .map(ownedRow),
      }),
  };

  return {
    rows,
    seedPlayer: () => {
      players += 1;
      return Promise.resolve(`player-${players}`);
    },
    seedDeck: ({ ownerId, name, cards }) => {
      decks += 1;
      const deckId = `deck-${decks}`;
      for (const card of cards) {
        deckRows.push({ ownerId, row: { deckId, deckName: name, ...card } });
      }
      return Promise.resolve(deckId);
    },
    seedOwned: (seed) => {
      owned.push(seed);
      return Promise.resolve();
    },
  };
}
