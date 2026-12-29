/**
 * In-memory `Deck`, `DeckCard`, `DeckSnapshot`, `DeckChangeSetApply` and `PublicDeckSearch` tables with the commit rule of a Prisma
 * interactive transaction, for the card routes under `/api/decks/[id]/cards`,
 * the command-zone route `/api/decks/[id]/command-zone`, and a snapshot
 * restore followed by a card write.
 *
 * Why: those routes must change a card, the deck's `updatedAt` and its
 * `version` together or not at all (B2-09, and the optimistic lock of
 * `lib/deck/deck-repository.ts`). A test can only see that through what stays
 * stored when one of the writes fails. So a write made outside `$transaction`
 * lands in the stored tables at once, and a write made through the `tx`
 * client lands only when the transaction's callback resolves; a throw
 * discards it.
 *
 * Rows reuse the deck-card shape of {@link deckCard} from the playtest fake.
 * `select` and `include` are ignored: a lookup returns the whole row, except
 * that `deck.findUnique` answers a nested `select.cards` with the deck's rows
 * that match its `where`, as the copy-limit lookup of the cards route reads
 * them. A `where` value of `undefined` filters nothing, `{ in: [...] }`
 * matches any listed value and `OR: [...]` any listed filter, as in Prisma.
 */
import {
  deckCard,
  FAKE_DECK,
  type FakeDeckCard,
} from "@/test/playtest-db-fake";
import { prismaQuery } from "@/test/prisma-query";
import type { StoredPublicDeckSearchRow } from "@/lib/community/deck-search/public-deck-search-store";

/** The `Deck` columns the search row reads and no route of this fake writes. */
type FakeSearchedColumns = {
  readonly name: string;
  readonly description: string;
  readonly targetBracket: number;
  readonly isPublic: boolean;
  readonly listedInSearch: boolean;
  readonly moderationState: string;
  readonly seekingFeedback: boolean;
  readonly isAIGenerated: boolean;
  readonly forkedFromDeckId: string | null;
  readonly createdAt: Date;
};

/** The `Deck` columns the card and command-zone routes read or write, and those search reads. */
export type FakeCardsDeck = FakeSearchedColumns & {
  readonly id: string;
  readonly userId: string;
  readonly commanderId: string | null;
  readonly commanderName: string | null;
  readonly partnerId: string | null;
  readonly companionId: string | null;
  readonly pairingType: string;
  /** The deck's format, which sets its copy limit. */
  readonly format: string;
  readonly updatedAt: Date;
  /** The optimistic-lock counter: how many card writes the deck has saved. */
  readonly version: number;
};

/**
 * The deck every reset starts from: a Commander deck owned by
 * `FAKE_DECK.userId`, with an empty command zone, last edited 2026-11-01,
 * after seven saved writes. It is private, as every new deck is.
 */
export const CARDS_DECK: FakeCardsDeck = {
  id: FAKE_DECK.id,
  userId: FAKE_DECK.userId,
  commanderId: null,
  commanderName: null,
  partnerId: null,
  companionId: null,
  pairingType: "none",
  format: "commander",
  updatedAt: new Date("2026-11-01T10:00:00.000Z"),
  version: 7,
  name: "Cards deck",
  description: "",
  targetBracket: 3,
  isPublic: false,
  listedInSearch: true,
  moderationState: "visible",
  seekingFeedback: false,
  isAIGenerated: false,
  forkedFromDeckId: null,
  createdAt: new Date("2026-10-01T10:00:00.000Z"),
};

type Filter = Readonly<Record<string, unknown>>;

/** A snapshot row, by the columns a change set reads back. */
type FakeSnapshotRow = {
  readonly id: string;
  readonly deckId: string;
  readonly name: string;
  readonly cardList: unknown;
};

/** A `DeckChangeSetApply` row (I-58 slice 16). */
type FakeChangeSetRow = {
  readonly id: string;
  readonly deckId: string;
  readonly kind: string;
  readonly reviewedVersion: number;
  readonly appliedVersion: number;
  readonly beforeSnapshotId: string | null;
  readonly changeSet: unknown;
  readonly inputsHash: string;
  readonly appliedAt: Date;
  readonly revertedAt: Date | null;
};

/** A `PublicDeckSearch` row, mapped: an interface has no index signature, which `matches` reads by. */
type FakeSearchRow = {
  readonly [Column in keyof StoredPublicDeckSearchRow]: StoredPublicDeckSearchRow[Column];
};

/** The tables. Writes replace a field, never mutate a row or an array. */
interface Tables {
  deck: FakeCardsDeck;
  cards: readonly FakeDeckCard[];
  snapshots: readonly FakeSnapshotRow[];
  changeSets: readonly FakeChangeSetRow[];
  searchRows: readonly FakeSearchRow[];
}

/** Prisma's `{ in: [...] }` list filter on one column. */
function isInFilter(
  value: unknown
): value is { readonly in: readonly unknown[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "in" in value &&
    Array.isArray(value.in)
  );
}

/** Whether `value` is a filter object, as each entry of Prisma's `OR` list is. */
function isFilter(value: unknown): value is Filter {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param row - Stored row.
 * @param where - Filter on top-level columns: a value to equal,
 *   `{ in: [...] }`, or `OR: [...]` of such filters.
 * @returns Whether the row holds every value of the filter.
 */
function matches(row: Filter, where: Filter): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (key === "OR" && Array.isArray(value)) {
      return value.some((option) => isFilter(option) && matches(row, option));
    }
    if (isInFilter(value)) return value.in.includes(row[key]);
    return row[key] === value;
  });
}

/** The nested card lookup a `deck.findUnique` may select. */
interface DeckLookup {
  readonly where: { readonly id: string };
  readonly select?: { readonly cards?: { readonly where?: Filter } };
}

/**
 * The `data` of a `deck.update`: plain columns, and the version either set or
 * stepped by Prisma's `{ increment }`, as a snapshot restore steps it
 * (`deckVersionStep`).
 */
type DeckUpdate = Omit<Partial<FakeCardsDeck>, "version"> & {
  readonly version?: number | { readonly increment: number };
};

/** @returns The deck's version after an update whose `data.version` is `value`. */
function updatedVersion(current: number, value: DeckUpdate["version"]): number {
  if (value === undefined) return current;
  if (typeof value === "number") return value;
  return current + value.increment;
}

/** The `where` and `data` of the version claim (`deck.updateMany`). */
interface VersionClaim {
  readonly where: { readonly id: string; readonly version?: number };
  readonly data: {
    readonly version: { readonly increment: number };
    readonly updatedAt: Date;
  };
}

/**
 * Builds a fresh fake database.
 *
 * @returns The Prisma-shaped client plus helpers to seed, break and inspect it.
 */
function createDeckCardsDb() {
  const stored: Tables = {
    deck: CARDS_DECK,
    cards: [],
    snapshots: [],
    changeSets: [],
    searchRows: [],
  };
  let failDeckTouch = false;
  let failCardWrite = false;
  let failCardInsert = false;
  let failSearchRow = false;
  let createdCount = 0;

  /** Throws once when a test planned the deck write to fail. */
  const throwIfDeckTouchFails = (): void => {
    if (!failDeckTouch) return;
    failDeckTouch = false;
    throw new Error("deck update failed");
  };

  /** Throws once when a test planned the card write to fail. */
  const throwIfCardWriteFails = (): void => {
    if (!failCardWrite) return;
    failCardWrite = false;
    throw new Error("card write failed");
  };

  /** Throws once when a test planned the bulk insert to fail. */
  const throwIfCardInsertFails = (): void => {
    if (!failCardInsert) return;
    failCardInsert = false;
    throw new Error("card insert failed");
  };

  /** Throws once when a test planned the write of the search row to fail. */
  const throwIfSearchRowFails = (): void => {
    if (!failSearchRow) return;
    failSearchRow = false;
    throw new Error("search row write failed");
  };

  /** What the search row is read from and written to; the deck's owner is a visible player. */
  const searchDelegatesOver = (tables: Tables) => ({
    $queryRaw: () =>
      Promise.resolve([{ id: tables.deck.userId, moderationState: "visible" }]),
    publicDeckSearch: {
      findMany: ({ where }: { readonly where: Filter }) =>
        Promise.resolve(tables.searchRows.filter((row) => matches(row, where))),
      upsert: ({
        where,
        create,
        update,
      }: {
        readonly where: Filter;
        readonly create: FakeSearchRow;
        readonly update: Partial<FakeSearchRow>;
      }) =>
        prismaQuery(() => {
          throwIfSearchRowFails();
          const current = tables.searchRows.find((row) => matches(row, where));
          const next = current ? { ...current, ...update } : create;
          tables.searchRows = [
            ...tables.searchRows.filter((row) => row !== current),
            next,
          ];
          return next;
        }),
      deleteMany: ({ where }: { readonly where: Filter }) =>
        prismaQuery(() => {
          throwIfSearchRowFails();
          const kept = tables.searchRows.filter((row) => !matches(row, where));
          const count = tables.searchRows.length - kept.length;
          tables.searchRows = kept;
          return { count };
        }),
    },
  });

  /**
   * Prisma-shaped delegates that read and write one copy of the tables. A
   * write that can fail goes through {@link prismaQuery}, so the failure
   * rejects the returned promise as Prisma's would.
   */
  const delegatesOver = (tables: Tables) => ({
    deck: {
      /** The deck with its rows, when it passes the filter. */
      findMany: ({ where }: { readonly where: Filter }) =>
        Promise.resolve(
          matches(tables.deck, where)
            ? [
                {
                  ...tables.deck,
                  cards: tables.cards.filter(
                    ({ deckId }) => deckId === tables.deck.id
                  ),
                },
              ]
            : []
        ),
      findUnique: ({ where, select }: DeckLookup) => {
        if (tables.deck.id !== where.id) return Promise.resolve(null);
        const cardLookup = select?.cards;
        if (cardLookup === undefined) return Promise.resolve(tables.deck);
        const cards = tables.cards.filter(
          (card) =>
            card.deckId === where.id && matches(card, cardLookup.where ?? {})
        );
        return Promise.resolve({ ...tables.deck, cards });
      },
      update: ({
        where,
        data: { version, ...columns },
      }: {
        readonly where: { readonly id: string };
        readonly data: DeckUpdate;
      }) =>
        prismaQuery(() => {
          throwIfDeckTouchFails();
          if (tables.deck.id !== where.id)
            throw new Error("Record to update not found.");
          tables.deck = {
            ...tables.deck,
            ...columns,
            version: updatedVersion(tables.deck.version, version),
          };
          return tables.deck;
        }),
      /** The compare-and-swap of the deck version: 1 when the filter matched. */
      updateMany: ({ where, data }: VersionClaim) =>
        prismaQuery(() => {
          throwIfDeckTouchFails();
          if (!matches(tables.deck, where)) return { count: 0 };
          tables.deck = {
            ...tables.deck,
            version: tables.deck.version + data.version.increment,
            updatedAt: data.updatedAt,
          };
          return { count: 1 };
        }),
    },
    deckCard: {
      findFirst: ({ where }: { readonly where: Filter }) =>
        Promise.resolve(
          tables.cards.find((card) => matches(card, where)) ?? null
        ),
      findMany: ({ where }: { readonly where: Filter }) =>
        Promise.resolve(tables.cards.filter((card) => matches(card, where))),
      create: ({ data }: { readonly data: Partial<FakeDeckCard> }) =>
        prismaQuery(() => {
          throwIfCardWriteFails();
          createdCount += 1;
          const card: FakeDeckCard = {
            ...deckCard(`created ${createdCount}`),
            ...data,
            // A revert gives a row its old id back.
            id: data.id ?? `card-created-${createdCount}`,
          };
          tables.cards = [...tables.cards, card];
          return card;
        }),
      /** Adds the rows in one statement, as a snapshot restore does. */
      createMany: ({
        data,
      }: {
        readonly data: readonly Partial<FakeDeckCard>[];
      }) =>
        prismaQuery(() => {
          throwIfCardInsertFails();
          const created = data.map((row): FakeDeckCard => {
            createdCount += 1;
            return {
              ...deckCard(`created ${createdCount}`),
              ...row,
              id: `card-created-${createdCount}`,
            };
          });
          tables.cards = [...tables.cards, ...created];
          return { count: created.length };
        }),
      update: ({
        where,
        data,
      }: {
        readonly where: Filter;
        readonly data: Partial<FakeDeckCard>;
      }) =>
        prismaQuery(() => {
          throwIfCardWriteFails();
          const current = tables.cards.find((card) => matches(card, where));
          if (!current) throw new Error("Record to update not found.");
          const next: FakeDeckCard = { ...current, ...data };
          tables.cards = tables.cards.map((card) =>
            card === current ? next : card
          );
          return next;
        }),
      /** Changes every matching row; the count says how many, as in Prisma. */
      updateMany: ({
        where,
        data,
      }: {
        readonly where: Filter;
        readonly data: Partial<FakeDeckCard>;
      }) =>
        prismaQuery(() => {
          throwIfCardWriteFails();
          const changed = tables.cards.filter((card) => matches(card, where));
          tables.cards = tables.cards.map((card) =>
            changed.includes(card) ? { ...card, ...data } : card
          );
          return { count: changed.length };
        }),
      delete: ({ where }: { readonly where: Filter }) =>
        prismaQuery(() => {
          throwIfCardWriteFails();
          const current = tables.cards.find((card) => matches(card, where));
          if (!current) throw new Error("Record to delete does not exist.");
          tables.cards = tables.cards.filter((card) => card !== current);
          return current;
        }),
      deleteMany: ({ where }: { readonly where: Filter }) =>
        prismaQuery(() => {
          throwIfCardWriteFails();
          const kept = tables.cards.filter((card) => !matches(card, where));
          const count = tables.cards.length - kept.length;
          tables.cards = kept;
          return { count };
        }),
    },
  });

  /** The delegates of a reviewed change set, over the same copy of the tables. */
  const changeSetDelegatesOver = (tables: Tables) => {
    const withSnapshot = (row: FakeChangeSetRow | undefined) =>
      row
        ? {
            ...row,
            beforeSnapshot:
              tables.snapshots.find(({ id }) => id === row.beforeSnapshotId) ??
              null,
          }
        : null;
    return {
      deckSnapshot: {
        create: ({ data }: { readonly data: Omit<FakeSnapshotRow, "id"> }) =>
          prismaQuery(() => {
            const row = { ...data, id: `snap-${tables.snapshots.length + 1}` };
            tables.snapshots = [...tables.snapshots, row];
            return row;
          }),
      },
      deckChangeSetApply: {
        create: ({
          data,
        }: {
          readonly data: Omit<
            FakeChangeSetRow,
            "id" | "appliedAt" | "revertedAt"
          >;
        }) =>
          prismaQuery(() => {
            const row: FakeChangeSetRow = {
              ...data,
              id: `change-set-${tables.changeSets.length + 1}`,
              appliedAt: new Date("2026-12-27T09:00:00.000Z"),
              revertedAt: null,
            };
            tables.changeSets = [...tables.changeSets, row];
            return withSnapshot(row);
          }),
        findUnique: ({
          where,
        }: {
          readonly where: { readonly deckId_reviewedVersion: Filter };
        }) =>
          Promise.resolve(
            withSnapshot(
              tables.changeSets.find((row) =>
                matches(row, where.deckId_reviewedVersion)
              )
            )
          ),
        /** The newest match: every caller orders by version, or names an id. */
        findFirst: ({ where }: { readonly where: Filter }) =>
          Promise.resolve(
            withSnapshot(
              tables.changeSets.findLast((row) => matches(row, where))
            )
          ),
        update: ({
          where,
          data,
        }: {
          readonly where: Filter;
          readonly data: Pick<FakeChangeSetRow, "revertedAt">;
        }) =>
          prismaQuery(() => {
            const current = tables.changeSets.find((row) =>
              matches(row, where)
            );
            if (!current) throw new Error("Record to update not found.");
            const next = { ...current, ...data };
            tables.changeSets = tables.changeSets.map((row) =>
              row === current ? next : row
            );
            return next;
          }),
      },
    };
  };

  const everyDelegateOver = (tables: Tables) => {
    const base = delegatesOver(tables);
    return {
      ...base,
      ...changeSetDelegatesOver(tables),
      ...searchDelegatesOver(tables),
      deck: { ...base.deck, findUniqueOrThrow: base.deck.findUnique },
    };
  };

  const outside = everyDelegateOver(stored);

  const prisma = {
    ...outside,
    user: {
      findUnique: ({ where }: { readonly where: { readonly id: string } }) =>
        Promise.resolve({
          id: where.id,
          name: null,
          email: null,
          image: null,
        }),
    },
    /** Runs `run` on a draft and stores the draft only if `run` resolves. */
    $transaction: async <Result>(
      run: (tx: ReturnType<typeof everyDelegateOver>) => Promise<Result>
    ): Promise<Result> => {
      const draft: Tables = { ...stored };
      const result = await run(everyDelegateOver(draft));
      Object.assign(stored, draft);
      return result;
    },
  };

  return {
    prisma,
    /**
     * Stores `deck` ({@link CARDS_DECK} by default) with `cards` and clears
     * any planned failure.
     *
     * @param cards - The deck's card rows.
     * @param deck - The deck row, for a test that starts from a filled command zone.
     */
    reset(
      cards: readonly FakeDeckCard[],
      deck: FakeCardsDeck = CARDS_DECK
    ): void {
      stored.deck = deck;
      stored.cards = cards;
      stored.snapshots = [];
      stored.changeSets = [];
      stored.searchRows = [];
      failDeckTouch = false;
      failCardWrite = false;
      failCardInsert = false;
      failSearchRow = false;
      createdCount = 0;
    },
    /**
     * Makes the next deck write (`deck.update`, or the version claim
     * `deck.updateMany`) throw, as a lost connection or a deck deleted
     * mid-request would.
     */
    failNextDeckTouch(): void {
      failDeckTouch = true;
    },
    /**
     * Makes the next card write (`deckCard.create`, `update`, `updateMany`,
     * `delete` or `deleteMany`) throw, as a constraint violation or a lost
     * connection would.
     */
    failNextCardWrite(): void {
      failCardWrite = true;
    },
    /**
     * Makes the next bulk insert (`deckCard.createMany`) throw, after the
     * writes before it in the same transaction succeeded, as a constraint
     * violation in the middle of a snapshot restore would.
     */
    failNextCardInsert(): void {
      failCardInsert = true;
    },
    /** Makes the next write of the deck's search row throw, as a lost connection would. */
    failNextSearchRowWrite(): void {
      failSearchRow = true;
    },
    /** @returns The search rows, one at most: the fake holds one deck. */
    searchRows: (): readonly FakeSearchRow[] => stored.searchRows,
    /** @returns The stored deck row. */
    deck: (): FakeCardsDeck => stored.deck,
    /** @returns Every stored card row, in insertion order. */
    cards: (): readonly FakeDeckCard[] => stored.cards,
  };
}

/** The shared fake; call `reset` in `beforeEach`. */
export const deckCardsDb = createDeckCardsDb();
