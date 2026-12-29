/**
 * Finding the decks a player keeps twice, when they ask (I-55 2.4).
 *
 * Deck building, application, on the `ComparedDecks` port. Two reads: the player's decks with who
 * leads each, then the main decks of those that another one is led alike, and nothing more when
 * there are none. Nothing is stored and no job runs. The rule is in `near-duplicates.ts`; making a
 * build of a pair is the usual creation, from another deck (2.3).
 *
 * @module deck/builds/find-near-duplicates
 */
import {
  decksLedAlike,
  mainDeckCopies,
  nearDuplicatePairs,
  sharePercent,
  type LedDeck,
  type MainDeckRow,
  type NearDuplicatePair,
} from "./near-duplicates";

/**
 * Decks one search compares, the last edited ones. The cost grows with the square of the decks
 * that have one commander: 500 of 75 different cards took 0.3 s (measured 2026-12-28).
 */
export const MAX_DECKS_COMPARED = 500;

/** Pairs one search answers: more is a list nobody reads. */
const MAX_PAIRS_ANSWERED = 50;

/** A row of a main deck, with its deck. */
export interface ComparedRow extends MainDeckRow {
  readonly deckId: string;
}

/**
 * The player's decks, as the comparison reads them. Implementations: `prismaComparedDecks`
 * (PostgreSQL) and `inMemoryComparedDecks` (tests); both pass `testing/compared-decks-contract.ts`.
 */
export interface ComparedDecks {
  /** @returns the player's decks, the last edited first */
  readonly lastEdited: (
    userId: string,
    limit: number
  ) => Promise<readonly LedDeck[]>;
  /** @returns the rows of the main zone of those of these decks that are the player's */
  readonly mainDeckRows: (
    userId: string,
    deckIds: readonly string[]
  ) => Promise<readonly ComparedRow[]>;
}

/** One pair, as the player reads it. */
export interface FoundPair extends Pick<
  NearDuplicatePair,
  "sharedCopies" | "largerSize"
> {
  readonly decks: readonly [PairedDeck, PairedDeck];
  /** Rounded down. */
  readonly percent: number;
}

/** One deck of a pair. */
export type PairedDeck = Pick<LedDeck, "id" | "name">;

/** What a search found. */
export interface NearDuplicates {
  /** The closest first, 50 at most. */
  readonly pairs: readonly FoundPair[];
  /** Every pair, those left out included. */
  readonly pairCount: number;
  /** How many decks were compared when the player has more; null when all were. */
  readonly decksCompared: number | null;
}

/** @throws when a read fails */
export async function findNearDuplicates(
  userId: string,
  decks: ComparedDecks
): Promise<NearDuplicates> {
  const read = await decks.lastEdited(userId, MAX_DECKS_COMPARED + 1);
  const groups = decksLedAlike(read.slice(0, MAX_DECKS_COMPARED));
  const found = nearDuplicatePairs(
    groups,
    await copiesByDeck(
      userId,
      groups.flat().map(({ id }) => id),
      decks
    )
  );
  return {
    pairs: found.slice(0, MAX_PAIRS_ANSWERED).map(foundPairOf),
    pairCount: found.length,
    decksCompared: read.length > MAX_DECKS_COMPARED ? MAX_DECKS_COMPARED : null,
  };
}

async function copiesByDeck(
  userId: string,
  deckIds: readonly string[],
  decks: ComparedDecks
) {
  // No second read for the many players whose decks all have commanders of their own.
  const rows =
    deckIds.length === 0 ? [] : await decks.mainDeckRows(userId, deckIds);
  return new Map(
    [...Map.groupBy(rows, ({ deckId }) => deckId)].map(([deckId, held]) => [
      deckId,
      mainDeckCopies(held),
    ])
  );
}

const pairedDeckOf = ({ id, name }: LedDeck): PairedDeck => ({ id, name });

const foundPairOf = (pair: NearDuplicatePair): FoundPair => {
  const [first, second] = pair.decks;
  return {
    decks: [pairedDeckOf(first), pairedDeckOf(second)],
    percent: sharePercent(pair),
    sharedCopies: pair.sharedCopies,
    largerSize: pair.largerSize,
  };
};
