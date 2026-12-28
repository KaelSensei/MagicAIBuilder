/**
 * The shared contract suite of the commitment row port (ADR 0005: one suite
 * per owned port, run against the in-memory fake and the real adapter).
 *
 * It pins what every `CommitmentRowRepository` must answer for "the rows one
 * player's commitment index is built from": the player's deck rows with each
 * deck's name, the decks that have builds, and the player's collection rows. It is a table of named
 * cases, {@link COMMITMENT_ROWS_CONTRACT_CASES}; each caller registers one
 * `it` per case. Callers: `in-memory-commitment-rows.test.ts` and
 * `prisma-commitment-rows.prisma.test.ts`.
 *
 * @module collection/testing/commitment-rows-contract
 */
import { expect } from "vitest";

import { buildCardOf, changesBetween } from "@/lib/deck/builds/build-rows";
import type { CountedBuild } from "@/lib/deck/builds/deck-build-store";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import type { CommitmentRowRepository } from "@/lib/collection/load-commitment-index";

/** One row of a seeded deck: the columns that decide a commitment. The card is named as its printing. */
export interface DeckRowSeed {
  readonly scryfallId: string;
  readonly quantity: number;
  readonly zone: string;
  readonly isCommander: boolean;
  readonly isPartner: boolean;
  readonly category: string;
}

/** A deck the harness stores for one case. */
export interface DeckSeed {
  readonly ownerId: string;
  readonly name: string;
  readonly cards: readonly DeckRowSeed[];
}

/** A build of a seeded deck, stored last among its builds. */
export type BuildSeed = Omit<CountedBuild, "id">;

/** One owned row the harness stores for one case. */
export interface OwnedSeed {
  readonly ownerId: string;
  readonly scryfallId: string;
  readonly quantity: number;
  readonly foil: boolean;
}

/** One adapter under test, with the seeding the suite needs. */
export interface CommitmentRowsHarness {
  readonly rows: CommitmentRowRepository;
  /** Stores a new player. @returns their id */
  readonly seedPlayer: () => Promise<string>;
  /** Stores `seed` as a new deck with its rows. @returns the new deck's id */
  readonly seedDeck: (seed: DeckSeed) => Promise<string>;
  /** Stores a build of a seeded deck. @returns its id */
  readonly seedBuild: (seed: BuildSeed) => Promise<string>;
  /** Stores one collection row. */
  readonly seedOwned: (seed: OwnedSeed) => Promise<void>;
}

/** One expectation of the contract: a behaviour sentence and the check that proves it. */
export interface CommitmentRowsContractCase {
  /** The test name each contract test file registers the case under. */
  readonly name: string;
  /**
   * Seeds and asserts through a fresh harness; rejects on a broken contract.
   * The real database keeps every row, so each case reads only players it
   * seeded.
   */
  readonly run: (harness: CommitmentRowsHarness) => Promise<void>;
}

/** Two main-deck copies of a non-commander card in the "ramp" category. */
export function aDeckRowSeed(
  overrides: Partial<DeckRowSeed> = {}
): DeckRowSeed {
  return {
    scryfallId: "sol-ring",
    quantity: 2,
    zone: "main",
    isCommander: false,
    isPartner: false,
    category: "ramp",
    ...overrides,
  };
}

/**
 * Every case of the `CommitmentRowRepository` contract, in the order the test
 * files register them. Each test file declares its own `it` per case, so the
 * tests are visible in the file that runs them (SonarCloud S2187).
 */
export const COMMITMENT_ROWS_CONTRACT_CASES: readonly CommitmentRowsContractCase[] =
  [
    {
      name: "reads a player's deck rows, each with its deck's name, and their collection rows",
      run: async (harness) => {
        const playerId = await harness.seedPlayer();
        const deckId = await harness.seedDeck({
          ownerId: playerId,
          name: "Artifacts",
          cards: [
            aDeckRowSeed(),
            aDeckRowSeed({ zone: "sideboard", quantity: 1 }),
            aDeckRowSeed({
              scryfallId: "atraxa",
              quantity: 1,
              isCommander: true,
              category: "commander",
            }),
          ],
        });
        await harness.seedOwned({
          ownerId: playerId,
          scryfallId: "sol-ring",
          quantity: 2,
          foil: false,
        });
        await harness.seedOwned({
          ownerId: playerId,
          scryfallId: "sol-ring",
          quantity: 1,
          foil: true,
        });

        const rows = await harness.rows.rowsOf(playerId);

        expect(rows.decks).toHaveLength(3);
        expect(rows.decks).toEqual(
          expect.arrayContaining([
            { deckId, deckName: "Artifacts", ...aDeckRowSeed() },
            {
              deckId,
              deckName: "Artifacts",
              ...aDeckRowSeed({ zone: "sideboard", quantity: 1 }),
            },
            {
              deckId,
              deckName: "Artifacts",
              ...aDeckRowSeed({
                scryfallId: "atraxa",
                quantity: 1,
                isCommander: true,
                category: "commander",
              }),
            },
          ])
        );
        expect(rows.collection).toHaveLength(2);
        expect(rows.collection).toEqual(
          expect.arrayContaining([
            { scryfallId: "sol-ring", quantity: 2 },
            { scryfallId: "sol-ring", quantity: 1 },
          ])
        );
      },
    },
    {
      name: "reads no row for a player with no deck and no collection",
      run: async (harness) => {
        const playerId = await harness.seedPlayer();

        const rows = await harness.rows.rowsOf(playerId);

        expect(rows).toEqual({ decks: [], collection: [], withBuilds: [] });
      },
    },
    {
      name: "never reads another player's deck rows or collection rows (security rule 2)",
      run: async (harness) => {
        const playerId = await harness.seedPlayer();
        const otherId = await harness.seedPlayer();
        const ownDeckId = await harness.seedDeck({
          ownerId: playerId,
          name: "Mine",
          cards: [aDeckRowSeed()],
        });
        await harness.seedDeck({
          ownerId: otherId,
          name: "Theirs",
          cards: [aDeckRowSeed({ scryfallId: "mana-crypt" })],
        });
        await harness.seedOwned({
          ownerId: playerId,
          scryfallId: "sol-ring",
          quantity: 1,
          foil: false,
        });
        await harness.seedOwned({
          ownerId: otherId,
          scryfallId: "mana-crypt",
          quantity: 4,
          foil: false,
        });

        const rows = await harness.rows.rowsOf(playerId);

        expect(rows).toEqual({
          decks: [{ deckId: ownDeckId, deckName: "Mine", ...aDeckRowSeed() }],
          collection: [{ scryfallId: "sol-ring", quantity: 1 }],
          withBuilds: [],
        });
      },
    },
    {
      name: "gives again, with its builds in the player's order, each deck that has some, empty or not",
      run: async (harness) => {
        const playerId = await harness.seedPlayer();
        const otherId = await harness.seedPlayer();
        const seedDeck = (ownerId: string, cards: readonly DeckRowSeed[]) =>
          harness.seedDeck({ ownerId, name: "Artifacts", cards });
        await seedDeck(playerId, [aDeckRowSeed()]);
        const deckId = await seedDeck(playerId, [aDeckRowSeed()]);
        const emptyId = await seedDeck(playerId, []);
        const changes = changesBetween(
          [],
          [buildCardOf(newDeckCard("Mystic Remora"))]
        );
        const build = {
          deckId,
          name: "B2",
          assembledSeparately: false,
          changes,
        };
        const paper = { ...build, name: "Paper", assembledSeparately: true };
        const first = await harness.seedBuild(build);
        const second = await harness.seedBuild(paper);
        const alone = { ...build, deckId: emptyId };
        const third = await harness.seedBuild(alone);
        await harness.seedBuild({
          ...build,
          deckId: await seedDeck(otherId, [aDeckRowSeed()]),
        });

        const { withBuilds } = await harness.rows.rowsOf(playerId);

        expect(withBuilds).toHaveLength(2);
        expect(withBuilds).toEqual(
          expect.arrayContaining([
            {
              id: deckId,
              name: "Artifacts",
              cards: [{ ...aDeckRowSeed(), name: "sol-ring" }],
              builds: [
                { ...build, id: first },
                { ...paper, id: second },
              ],
            },
            {
              id: emptyId,
              name: "Artifacts",
              cards: [],
              builds: [{ ...alone, id: third }],
            },
          ])
        );
      },
    },
  ];
