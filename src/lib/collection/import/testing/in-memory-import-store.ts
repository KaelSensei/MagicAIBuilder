/**
 * An in-memory `CollectionImportStore` for tests (ADR 0005). Work runs on a copy
 * of the table that is stored only when it ends well, and a row another write
 * touched meanwhile refuses it, as PostgreSQL's repeatable read does.
 *
 * Contract: `import-store-contract.ts`.
 *
 * @module collection/import/testing/in-memory-import-store
 */
import type { NewOwnedCard } from "@/lib/collection/import/import-changes";
import { ownedKey } from "@/lib/collection/import/import-plan";
import {
  CollectionChangedError,
  type CollectionRows,
} from "@/lib/collection/import/import-store";
import type { ImportStoreHarness } from "./import-store-contract";

/** The fake, with what its tests look at. */
export interface InMemoryImportStore extends ImportStoreHarness {
  /** Every row a player holds, in the order it was stored. */
  readonly rowsOf: (userId: string) => readonly NewOwnedCard[];
  /** Runs `write` once, after the next transaction has read the rows. */
  readonly beforeNextWrite: (write: () => Promise<void>) => void;
  /** Makes the next `setCounts` reject, as a lost connection would. */
  readonly failNextSetCounts: () => void;
}

type Table = Map<string, NewOwnedCard>;

/** @returns a new, empty store */
export function inMemoryImportStore(): InMemoryImportStore {
  const tables = new Map<string, Table>();
  const tableOf = (userId: string): Table => tables.get(userId) ?? new Map();
  let players = 0;
  let interruption: (() => Promise<void>) | null = null;
  let failing = false;

  const interrupt = async (): Promise<void> => {
    const write = interruption;
    interruption = null;
    await write?.();
  };

  /** The player's rows on a draft; a row that differs from `start` now was written meanwhile. */
  const rowsOn = (
    userId: string,
    start: Table,
    draft: Table
  ): CollectionRows => {
    const refuseIfMoved = (key: string): void => {
      if (tableOf(userId).get(key) !== start.get(key)) {
        throw new CollectionChangedError();
      }
    };
    return {
      read: async () => [...draft.values()],
      create: async (cards) => {
        await interrupt();
        for (const card of cards) {
          const key = ownedKey(card);
          refuseIfMoved(key);
          if (draft.has(key)) throw new CollectionChangedError();
          draft.set(key, card);
        }
      },
      setCounts: async (changes) => {
        await interrupt();
        if (failing) {
          failing = false;
          throw new Error("The connection was lost");
        }
        for (const change of changes) {
          const key = ownedKey(change);
          refuseIfMoved(key);
          const row = draft.get(key);
          if (!row) throw new CollectionChangedError();
          draft.set(key, { ...row, quantity: change.to });
        }
      },
      remove: async (cards) => {
        await interrupt();
        for (const card of cards) {
          const key = ownedKey(card);
          refuseIfMoved(key);
          if (!draft.delete(key)) throw new CollectionChangedError();
        }
      },
    };
  };

  return {
    store: {
      atomically: async (userId, work) => {
        const start = tableOf(userId);
        const draft: Table = new Map(start);
        const result = await work(rowsOn(userId, start, draft));
        tables.set(userId, draft);
        return result;
      },
    },
    seedPlayer: async () => {
      players += 1;
      return `player-${players}`;
    },
    seedCard: async (userId, card) => {
      tables.set(userId, new Map(tableOf(userId)).set(ownedKey(card), card));
    },
    setCountElsewhere: async (userId, { quantity, ...card }) => {
      const key = ownedKey(card);
      const row = tableOf(userId).get(key);
      if (!row) throw new Error("No such row");
      const next = new Map(tableOf(userId)).set(key, { ...row, quantity });
      tables.set(userId, next);
    },
    rowsOf: (userId) => [...tableOf(userId).values()],
    beforeNextWrite: (write) => {
      interruption = write;
    },
    failNextSetCounts: () => {
      failing = true;
    },
  };
}
