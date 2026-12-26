/**
 * The port an import writes the collection through.
 *
 * Collection context, application. `prisma-import-store.ts` is the PostgreSQL
 * adapter and `testing/in-memory-import-store.ts` the fake; both pass the
 * contract in `testing/import-store-contract.ts`.
 *
 * @module collection/import/import-store
 */
import type { CountChange, NewOwnedCard } from "./import-changes";
import type { OwnedRow } from "./import-plan";

/** The part of a stored row an import compares: which card, and how many. */
export type StoredCount = Pick<OwnedRow, "scryfallId" | "foil" | "quantity">;

/** Which row of a player's collection: a printing in one finish. */
export type OwnedCard = Pick<OwnedRow, "scryfallId" | "foil">;

/** One player's collection rows, inside one transaction. */
export interface CollectionRows {
  /** Every row of the player's collection. */
  readonly read: () => Promise<readonly StoredCount[]>;
  /** Stores new rows for the player. */
  readonly create: (cards: readonly NewOwnedCard[]) => Promise<void>;
  /** Sets the count of rows the player holds; their other columns stay. */
  readonly setCounts: (changes: readonly CountChange[]) => Promise<void>;
  /** Removes rows the player holds; one that is no longer there refuses them all. */
  readonly remove: (cards: readonly OwnedCard[]) => Promise<void>;
}

/**
 * Another write reached one of these rows first: a card was added, edited or
 * removed since `read`. The transaction that throws it has stored nothing.
 */
export class CollectionChangedError extends Error {
  constructor(options?: ErrorOptions) {
    super("The collection changed during the import", options);
    this.name = "CollectionChangedError";
  }
}

/** Where a player's collection is written. */
export interface CollectionImportStore {
  /**
   * Runs `work` on one player's rows: all of its writes are stored, or none.
   * No other player's row can be read or written through it.
   *
   * @throws {CollectionChangedError} when another write got in between
   * @throws what `work` throws
   */
  readonly atomically: <Result>(
    userId: string,
    work: (rows: CollectionRows) => Promise<Result>
  ) => Promise<Result>;
}
