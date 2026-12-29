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
import type { CommitmentCollectionRow } from "@/lib/collection/commitment-index";
import type { CommitmentRowRepository } from "@/lib/collection/load-commitment-index";
import type { CountedBuild } from "@/lib/deck/builds/deck-build-store";

import type {
  CommitmentRowsHarness,
  DeckSeed,
  OwnedSeed,
} from "./commitment-rows-contract";

/** The fake, with the seeding its tests and the contract use. */
export type InMemoryCommitmentRows = CommitmentRowsHarness;

/** A stored deck, with its owner and its rows. */
interface StoredDeck extends DeckSeed {
  readonly id: string;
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
  const decks: StoredDeck[] = [];
  const builds: CountedBuild[] = [];
  const owned: OwnedSeed[] = [];
  let players = 0;

  const decksOf = (userId: string) =>
    decks.filter(({ ownerId }) => ownerId === userId);
  const rows: CommitmentRowRepository = {
    rowsOf: (userId) =>
      Promise.resolve({
        decks: decksOf(userId).flatMap(({ id, name, cards }) =>
          cards.map((row) => ({ deckId: id, deckName: name, ...row }))
        ),
        collection: owned
          .filter((seed) => seed.ownerId === userId)
          .map(ownedRow),
        withBuilds: decksOf(userId).flatMap(({ id, name, cards }) => {
          const ofDeck = builds.filter(({ deckId }) => deckId === id);
          const rows = cards.map((row) => ({ ...row, name: row.scryfallId }));
          return ofDeck.length > 0
            ? [{ id, name, cards: rows, builds: ofDeck }]
            : [];
        }),
      }),
  };

  return {
    rows,
    seedPlayer: () => {
      players += 1;
      return Promise.resolve(`player-${players}`);
    },
    seedDeck: (seed) => {
      const id = `deck-${decks.length + 1}`;
      decks.push({ ...seed, id });
      return Promise.resolve(id);
    },
    seedBuild: (seed) => {
      const id = `build-${builds.length + 1}`;
      builds.push({ ...seed, id });
      return Promise.resolve(id);
    },
    seedOwned: (seed) => {
      owned.push(seed);
      return Promise.resolve();
    },
  };
}
