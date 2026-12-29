/**
 * The in-memory fake of the `PublicDeckSearchStore` port (ADR 0005).
 *
 * @module community/deck-search/testing/in-memory-public-deck-search-store
 */
import type { DeckForSearch } from "@/lib/community/deck-search/public-deck-search-row";
import type {
  PublicDeckSearchStore,
  StoredPublicDeckSearchRow,
} from "@/lib/community/deck-search/public-deck-search-store";

/** The fake, with its tables open to a test. */
export interface InMemoryPublicDeckSearchStore extends PublicDeckSearchStore {
  readonly decks: Map<string, DeckForSearch>;
  readonly rows: Map<string, StoredPublicDeckSearchRow>;
}

/** The values stored under `keys`; a key with none is left out. */
function pick<Value>(
  table: ReadonlyMap<string, Value>,
  keys: readonly string[]
): readonly Value[] {
  return [...new Set(keys)].flatMap((key) => table.get(key) ?? []);
}

/** A new store over `decks`, with no row yet. */
export function inMemoryPublicDeckSearchStore(
  decks: readonly DeckForSearch[] = []
): InMemoryPublicDeckSearchStore {
  const stored = new Map(decks.map((deck) => [deck.id, deck]));
  const rows = new Map<string, StoredPublicDeckSearchRow>();
  return {
    decks: stored,
    rows,
    readDecks: (deckIds) => Promise.resolve(pick(stored, deckIds)),
    readRows: (deckIds) => Promise.resolve(pick(rows, deckIds)),
    save: (saved, listedAt) => {
      for (const row of saved) {
        const kept = rows.get(row.deckId)?.listedAt ?? listedAt;
        rows.set(row.deckId, { ...row, listedAt: kept });
      }
      return Promise.resolve();
    },
    remove: (deckIds) => {
      for (const deckId of deckIds) rows.delete(deckId);
      return Promise.resolve();
    },
  };
}

/** One write a store received: its method and the decks it named. */
export type RecordedWrite = readonly ["save" | "remove", readonly string[]];

/** `store`, keeping the writes it is sent: on a database each is a statement a save waits for. */
export function recordingWrites(
  store: PublicDeckSearchStore
): PublicDeckSearchStore & { readonly writes: RecordedWrite[] } {
  const writes: RecordedWrite[] = [];
  return {
    ...store,
    writes,
    save: (rows, listedAt) => {
      writes.push(["save", rows.map(({ deckId }) => deckId)]);
      return store.save(rows, listedAt);
    },
    remove: (deckIds) => {
      writes.push(["remove", deckIds]);
      return store.remove(deckIds);
    },
  };
}
