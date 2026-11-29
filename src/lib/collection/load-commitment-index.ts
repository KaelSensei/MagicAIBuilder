/**
 * One player's commitment index, read from their own deck rows and
 * collection rows (I-16 slice 6).
 *
 * Collection context, application. Holds the port the rows come through and
 * the use case `GET /api/collection/commitments` calls; no framework or
 * database import. The PostgreSQL adapter is `prismaCommitmentRows` in
 * `lib/collection/prisma-commitment-rows.ts`; the fake is
 * `inMemoryCommitmentRows` in `lib/collection/testing/`. Both pass the
 * contract in `lib/collection/testing/commitment-rows-contract.ts`.
 *
 * @module collection/load-commitment-index
 */
import {
  commitmentIndex,
  type CommitmentCollectionRow,
  type CommitmentDeckRow,
  type CommitmentIndex,
} from "./commitment-index";

/** The rows one player's index is built from. */
export interface CommitmentSourceRows {
  readonly decks: readonly CommitmentDeckRow[];
  readonly collection: readonly CommitmentCollectionRow[];
}

/** The port: where one player's deck rows and collection rows are read from. */
export interface CommitmentRowRepository {
  /**
   * Reads the rows of one player's own decks and collection.
   *
   * @param userId - the signed-in player's id, from the session; never an id
   *   the request supplied (security rule 2: authorise by ownership)
   * @returns every row of the player's decks, each with its deck's name, and
   *   every row of the player's collection; never another player's row
   * @throws when the rows cannot be read
   */
  rowsOf(userId: string): Promise<CommitmentSourceRows>;
}

/**
 * Builds one player's commitment index.
 *
 * @param rows - where the player's rows are read from
 * @param userId - the signed-in player's id, from the session
 * @returns the index, or `rejected` when a stored quantity is not a copy
 *   count (`commitmentIndex`)
 * @throws when the rows cannot be read; the route answers 500
 */
export async function loadCommitmentIndex(
  rows: CommitmentRowRepository,
  userId: string
): Promise<CommitmentIndex> {
  const { decks, collection } = await rows.rowsOf(userId);
  return commitmentIndex(decks, collection);
}
