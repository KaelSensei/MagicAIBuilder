/**
 * What every `PlanReader` must do, as cases any adapter's test file runs (ADR 0005). How copies are
 * counted is `buildAcquisitionPlan`'s, with its own tests.
 *
 * @module collection/wanted/fill/testing/plan-reader-contract
 */
import { expect } from "vitest";
import type { AcquisitionMode } from "@/lib/collection/acquisition-intent";
import type { PlanReader } from "@/lib/collection/wanted/fill/plan-reader";

/** A deck of one-copy cards unless it says otherwise, each named as its printing. */
export interface PlanDeckSeed {
  readonly ownerId: string;
  readonly name: string;
  /** Copies by printing. */
  readonly cards: Readonly<Record<string, number>>;
  /** What its owner chose for a missing printing. */
  readonly choices?: Readonly<Record<string, AcquisitionMode>>;
}

/** A reader under test, with a way to fill what it reads. */
export interface PlanReaderHarness {
  readonly reader: PlanReader;
  /** @returns the id of a new player */
  readonly seedPlayer: () => Promise<string>;
  /** @returns the id of the deck */
  readonly seedDeck: (seed: PlanDeckSeed) => Promise<string>;
  readonly seedOwned: (
    ownerId: string,
    scryfallId: string,
    quantity: number
  ) => Promise<void>;
}

/** One promise of the port. */
export interface PlanReaderCase {
  readonly name: string;
  readonly run: (harness: PlanReaderHarness) => Promise<void>;
}

/** Two players: Ana's two decks share a ring, of which she owns one; Bo has a deck. */
async function twoPlayers(harness: PlanReaderHarness) {
  const [ana, bo] = [await harness.seedPlayer(), await harness.seedPlayer()];
  const artifacts = await harness.seedDeck({
    ownerId: ana,
    name: "Artifacts",
    cards: { ring: 1, signet: 1 },
    choices: { signet: "proxy_now" },
  });
  const spells = await harness.seedDeck({
    ownerId: ana,
    name: "Spells",
    cards: { ring: 1, bolt: 2 },
  });
  const theirs = await harness.seedDeck({
    ownerId: bo,
    name: "Theirs",
    cards: { ring: 1 },
  });
  await harness.seedOwned(ana, "ring", 1);
  await harness.seedOwned(bo, "bolt", 4);
  return { ana, bo, artifacts, spells, theirs };
}

/** The cases every adapter runs. */
export const PLAN_READER_CASES: readonly PlanReaderCase[] = [
  {
    name: "gives a new player no deck, and nothing missing",
    run: async ({ reader, seedPlayer }) => {
      const ana = await seedPlayer();
      expect(await reader.decks(ana)).toEqual([]);
      expect(await reader.missing(ana, null)).toEqual([]);
    },
  },
  {
    name: "names the player's own decks",
    run: async (harness) => {
      const { ana, artifacts, spells } = await twoPlayers(harness);
      const decks = await harness.reader.decks(ana);
      expect(decks.toSorted((a, b) => a.name.localeCompare(b.name))).toEqual([
        { id: artifacts, name: "Artifacts" },
        { id: spells, name: "Spells" },
      ]);
    },
  },
  {
    name: "counts all the decks at once, net of the player's own copies, with each deck's choice",
    run: async (harness) => {
      const { ana, artifacts } = await twoPlayers(harness);
      const missing = await harness.reader.missing(ana, null);
      expect(
        missing?.toSorted((a, b) => a.name.localeCompare(b.name))
      ).toMatchObject([
        { scryfallId: "bolt", acquireQuantity: 2, ownedQuantity: 0 },
        { scryfallId: "ring", acquireQuantity: 1, ownedQuantity: 1 },
        {
          scryfallId: "signet",
          acquireQuantity: 0,
          deferred: [{ id: artifacts, mode: "proxy_now", quantity: 1 }],
        },
      ]);
    },
  },
  {
    name: "counts only the decks asked for",
    run: async (harness) => {
      const { ana, spells } = await twoPlayers(harness);
      expect(await harness.reader.missing(ana, [spells])).toMatchObject([
        { scryfallId: "bolt", acquireQuantity: 2 },
      ]);
    },
  },
  {
    name: "answers alike for another player's deck and for one that never was, even beside one's own",
    run: async (harness) => {
      const { ana, spells, theirs } = await twoPlayers(harness);
      for (const other of [theirs, "never-was"]) {
        expect(await harness.reader.missing(ana, [other])).toBeNull();
        expect(await harness.reader.missing(ana, [spells, other])).toBeNull();
      }
    },
  },
];
