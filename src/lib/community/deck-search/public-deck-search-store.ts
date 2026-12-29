/**
 * The port over the decks deck search may list and the rows it keeps for them.
 *
 * Community context, I-75 slice 1. `prisma-public-deck-search-store.ts` implements it on a
 * transaction and `testing/in-memory-public-deck-search-store.ts` stands in for it in tests; both
 * pass `testing/public-deck-search-store-contract.ts` (ADR 0005).
 *
 * @module community/deck-search/public-deck-search-store
 */
import type {
  DeckForSearch,
  PublicDeckSearchRow,
} from "./public-deck-search-row";

/** A row as stored: with the day the deck entered search. */
export interface StoredPublicDeckSearchRow extends PublicDeckSearchRow {
  readonly listedAt: Date;
}

/** Reads the decks and writes their search rows. Every method rejects when the database does. */
export interface PublicDeckSearchStore {
  /**
   * The decks as they are now, with every card row, in no order.
   *
   * It may leave out a deck that is itself private, unlisted or hidden, and never says so. It
   * always answers with the owner's current state, held until the transaction ends, so a
   * moderator who hides the profile meanwhile waits and then finds the row.
   */
  readDecks(deckIds: readonly string[]): Promise<readonly DeckForSearch[]>;
  /** The rows these decks have, in no order. */
  readRows(
    deckIds: readonly string[]
  ): Promise<readonly StoredPublicDeckSearchRow[]>;
  /** Stores each row in place of its deck's own, whose `listedAt` it keeps when there is one. */
  save(rows: readonly PublicDeckSearchRow[], listedAt: Date): Promise<void>;
  /** Removes the rows of these decks; a deck without one is no error. */
  remove(deckIds: readonly string[]): Promise<void>;
}
