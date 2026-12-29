/**
 * The deck's rows once a bulk edit is stored, for the tests and the in-memory build store.
 *
 * Deck building, test kit, on the rule of the in-memory deck repository, which has the contract of
 * the PostgreSQL one.
 *
 * @module deck/builds/testing/rows-after-write
 */
import type {
  BulkEditWrite,
  StoredDeckCard,
} from "@/lib/deck/deck-repository-port";
import { bulkEditedRows } from "@/lib/deck/testing/in-memory-deck-repository";

let added = 0;

/** @throws when the edit names a row the deck does not hold */
export const rowsAfterWrite = (
  rows: readonly StoredDeckCard[],
  write: BulkEditWrite
): readonly StoredDeckCard[] =>
  bulkEditedRows(
    rows,
    write,
    write.addCards.map((card) => ({
      ...card,
      id: `added-${++added}`,
      deckId: rows[0]?.deckId ?? "deck-1",
      notes: card.notes ?? null,
    }))
  );
