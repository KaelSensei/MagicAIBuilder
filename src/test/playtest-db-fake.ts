/**
 * In-memory Prisma tables behind recorded playtests (one deck, its cards,
 * snapshots and sessions), so tests can follow a run to the stored rows.
 * Supports equality `where`, `orderBy` on `createdAt` and `take`; `select`
 * and `include` are ignored, and a deck comes back with its cards. Card rows
 * can be deleted and created in bulk, the deck's commander columns updated
 * and a snapshot deleted, as a snapshot restore and delete do.
 */
import { prismaQuery } from "@/test/prisma-query";

/** One `DeckCard` row, with the columns a snapshot copies. */
export type FakeDeckCard = {
  readonly id: string;
  readonly deckId: string;
  readonly scryfallId: string;
  readonly name: string;
  readonly manaCost: string;
  readonly cmc: number;
  readonly typeLine: string;
  readonly oracleText: string;
  readonly power: string | null;
  readonly toughness: string | null;
  readonly colorIdentity: readonly string[];
  readonly isGameChanger: boolean;
  readonly isBanned: boolean;
  readonly price: number | null;
  readonly imageUri: string;
  readonly artCropUri: string;
  readonly category: string;
  readonly quantity: number;
  readonly isCommander: boolean;
  readonly isPartner: boolean;
  readonly notes: string | null;
  readonly zone: string;
  readonly printingSource: string;
};

/** One `Deck` row, reduced to the columns the playtest and snapshot routes read. */
export type FakeDeck = {
  readonly id: string;
  readonly userId: string;
  readonly commanderId: string | null;
  readonly commanderName: string | null;
  readonly partnerId: string | null;
  readonly companionId: string | null;
  /** The optimistic-lock counter a snapshot restore steps. */
  readonly version: number;
};

/** One stored `DeckSnapshot` row. */
export type FakeSnapshot = {
  readonly id: string;
  readonly deckId: string;
  readonly name: string;
  readonly cardList: unknown;
  readonly commander: string | null;
  readonly cardCount: number;
  readonly createdAt: Date;
};

/** One stored `PlaytestSession` row. */
export type FakeSession = {
  readonly id: string;
  readonly deckId: string;
  readonly userId: string;
  readonly result: string;
  readonly turns: number;
  readonly mulliganCount: number;
  readonly difficulty: string | null;
  readonly notes: string | null;
  readonly proposedChange: string | null;
  readonly snapshotId: string | null;
  readonly cardsSeen: number | null;
  readonly additionalCardsSeen: number | null;
  readonly createdAt: Date;
};

type Row = Readonly<Record<string, unknown>>;

interface FindArgs {
  readonly where?: Row;
  readonly orderBy?: { readonly createdAt?: "asc" | "desc" };
  readonly take?: number;
}

interface CreateArgs {
  readonly data: Row;
}

/** The deck every fake starts from, after four saved card writes. */
export const FAKE_DECK: FakeDeck = {
  id: "deck-1",
  userId: "owner-1",
  commanderId: null,
  commanderName: null,
  partnerId: null,
  companionId: null,
  version: 4,
};

/**
 * @param name - Card name; the Scryfall id and row id are derived from it.
 * @param overrides - Columns that differ from a one-copy main-deck card.
 * @returns A deck card row of {@link FAKE_DECK}.
 */
export function deckCard(
  name: string,
  overrides: Partial<FakeDeckCard> = {}
): FakeDeckCard {
  const slug = name.toLowerCase().replaceAll(/\W+/g, "-");
  return {
    id: `card-${slug}`,
    deckId: FAKE_DECK.id,
    scryfallId: `scryfall-${slug}`,
    name,
    manaCost: "",
    cmc: 0,
    typeLine: "",
    oracleText: "",
    power: null,
    toughness: null,
    colorIdentity: [],
    isGameChanger: false,
    isBanned: false,
    price: null,
    imageUri: "",
    artCropUri: "",
    category: "other",
    quantity: 1,
    isCommander: false,
    isPartner: false,
    notes: null,
    zone: "main",
    printingSource: "legacy",
    ...overrides,
  };
}

/**
 * @param row - Stored row.
 * @param where - Equality filter; undefined values are ignored, as Prisma does.
 * @returns Whether the row satisfies every filter field.
 */
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(
    ([key, value]) => value === undefined || row[key] === value
  );
}

/**
 * @param rows - Table contents in insertion order.
 * @param args - Prisma-style find arguments.
 * @returns The matching rows, ordered and limited.
 */
function find<T extends Row & { readonly createdAt: Date }>(
  rows: readonly T[],
  args: FindArgs
): T[] {
  const found = rows.filter((row) => matches(row, args.where));
  const direction = args.orderBy?.createdAt;
  if (direction) {
    const sign = direction === "asc" ? 1 : -1;
    found.sort(
      (left, right) =>
        sign * (left.createdAt.getTime() - right.createdAt.getTime())
    );
  }
  return args.take === undefined ? found : found.slice(0, args.take);
}

/**
 * @returns A copy of `value`, as a JSON column stores it, so a later change
 *   to the caller's array cannot reach the stored row. A structured clone is
 *   enough: both routes that create a snapshot store `toJsonPayload` output
 *   (through `snapshotContent` in `lib/deck/deck-version.ts`), which holds
 *   JSON values only, so no `Date` or `undefined` is left for a JSON round
 *   trip to convert.
 */
function asStoredJson(value: unknown): unknown {
  return structuredClone(value);
}

/** @returns `value` when it is a string, otherwise `fallback`. */
function text(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

/** @returns `value` when it is a string, otherwise null. */
function nullableText(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/** @returns `value` when it is a number, otherwise `fallback`. */
function count(value: unknown, fallback: number): number {
  return typeof value === "number" ? value : fallback;
}

/** @returns `value` when it is a number, otherwise null. */
function nullableCount(value: unknown): number | null {
  return typeof value === "number" ? value : null;
}

/** Whether `value` is Prisma's `{ increment: n }` on a number column. */
function isIncrement(value: unknown): value is { readonly increment: number } {
  return (
    typeof value === "object" &&
    value !== null &&
    "increment" in value &&
    typeof value.increment === "number"
  );
}

/**
 * @returns The deck's version after an update whose `data.version` is
 *   `value`: stepped by `{ increment }`, kept when the update leaves it out.
 */
function nextVersion(current: number, value: unknown): number {
  return isIncrement(value) ? current + value.increment : current;
}

/**
 * Builds a fresh fake database.
 *
 * @returns The Prisma-shaped client plus helpers to seed, edit and inspect it.
 */
function createPlaytestDb() {
  let deck = FAKE_DECK;
  /** Seeded as `FakeDeckCard`s; `createMany` adds the rows it is given as they are. */
  let cards: readonly Row[] = [];
  let snapshots: FakeSnapshot[] = [];
  let sessions: FakeSession[] = [];
  let sequence = 0;

  /** Strictly increasing timestamps, so "newest first" is never a tie. */
  const nextCreatedAt = (): Date =>
    new Date(Date.UTC(2026, 10, 9, 12, 0, 0, ++sequence));

  /**
   * Prisma-shaped delegates. Reads resolve directly; writes go through
   * {@link prismaQuery}, so a write that throws rejects as Prisma's would.
   */
  const tables = {
    user: {
      findUnique: ({ where }: { readonly where: { readonly id?: string } }) =>
        Promise.resolve({
          id: where.id ?? deck.userId,
          name: null,
          email: null,
          image: null,
        }),
    },
    deck: {
      findUnique: ({ where }: FindArgs) =>
        Promise.resolve(
          matches(deck, where) ? { ...deck, cards: [...cards] } : null
        ),
      /** Counts the deck when it matches, version included; a restore's check writes no other column. */
      updateMany: ({ where }: FindArgs) =>
        Promise.resolve({ count: matches(deck, where) ? 1 : 0 }),
      /**
       * Writes the commander and companion columns and the version step, the
       * only columns a restore changes. An absent `companionId` or `version`
       * is no write, as in Prisma.
       */
      update: ({ where, data }: FindArgs & CreateArgs) =>
        prismaQuery(() => {
          // Prisma rejects an update that matches no row (P2025).
          if (!matches(deck, where)) throw new Error("Record to update not found.");
          deck = {
            ...deck,
            commanderId: nullableText(data.commanderId),
            commanderName: nullableText(data.commanderName),
            partnerId: nullableText(data.partnerId),
            companionId:
              "companionId" in data
                ? nullableText(data.companionId)
                : deck.companionId,
            version: nextVersion(deck.version, data.version),
          };
          return deck;
        }),
    },
    deckCard: {
      findMany: ({ where }: FindArgs) =>
        Promise.resolve(cards.filter((card) => matches(card, where))),
      deleteMany: ({ where }: FindArgs) =>
        prismaQuery(() => {
          const kept = cards.filter((card) => !matches(card, where));
          const count = cards.length - kept.length;
          cards = kept;
          return { count };
        }),
      createMany: ({ data }: { readonly data: readonly Row[] }) =>
        prismaQuery(() => {
          const created = data.map((row) => ({
            id: `card-${++sequence}`,
            ...row,
          }));
          cards = [...cards, ...created];
          return { count: created.length };
        }),
    },
    deckSnapshot: {
      findFirst: (args: FindArgs) =>
        Promise.resolve(find(snapshots, args)[0] ?? null),
      findMany: (args: FindArgs) => Promise.resolve(find(snapshots, args)),
      delete: ({ where }: FindArgs) =>
        prismaQuery(() => {
          const [doomed] = find(snapshots, { where });
          // Prisma rejects a delete that matches no row (P2025).
          if (!doomed) throw new Error("Record to delete does not exist.");
          snapshots = snapshots.filter((snapshot) => snapshot !== doomed);
          return doomed;
        }),
      create: ({ data }: CreateArgs) =>
        prismaQuery(() => {
          const snapshot: FakeSnapshot = {
            id: `snapshot-${snapshots.length + 1}`,
            deckId: text(data.deckId, ""),
            name: text(data.name, ""),
            cardList: asStoredJson(data.cardList),
            commander: nullableText(data.commander),
            cardCount: count(data.cardCount, 0),
            createdAt: nextCreatedAt(),
          };
          snapshots.push(snapshot);
          return snapshot;
        }),
    },
    playtestSession: {
      findMany: (args: FindArgs) => Promise.resolve(find(sessions, args)),
      create: ({ data }: CreateArgs) =>
        prismaQuery(() => {
          const session: FakeSession = {
            id: `session-${sessions.length + 1}`,
            deckId: text(data.deckId, ""),
            userId: text(data.userId, ""),
            result: text(data.result, ""),
            turns: count(data.turns, 0),
            mulliganCount: count(data.mulliganCount, 0),
            difficulty: nullableText(data.difficulty),
            notes: nullableText(data.notes),
            proposedChange: nullableText(data.proposedChange),
            snapshotId: nullableText(data.snapshotId),
            cardsSeen: nullableCount(data.cardsSeen),
            additionalCardsSeen: nullableCount(data.additionalCardsSeen),
            createdAt: nextCreatedAt(),
          };
          sessions.push(session);
          return session;
        }),
    },
  };

  const prisma = {
    ...tables,
    /** Interactive transactions run against the same tables, without rollback. */
    $transaction: async <T>(
      run: (tx: typeof tables) => Promise<T>
    ): Promise<T> => run(tables),
  };

  return {
    prisma,
    /**
     * Empties every table and stores {@link FAKE_DECK} with `deckCards`.
     *
     * @param deckCards - The deck's saved card rows.
     */
    reset(deckCards: readonly FakeDeckCard[]): void {
      deck = FAKE_DECK;
      cards = deckCards;
      snapshots = [];
      sessions = [];
      sequence = 0;
    },
    /**
     * Replaces the deck's saved cards, as an edit in the builder would.
     *
     * @param deckCards - The new card rows.
     */
    saveCards(deckCards: readonly FakeDeckCard[]): void {
      cards = deckCards;
    },
    /** @returns Every stored snapshot, oldest first. */
    snapshots: (): readonly FakeSnapshot[] => [...snapshots],
    /** @returns Every stored session, oldest first. */
    sessions: (): readonly FakeSession[] => [...sessions],
  };
}

/** The shared fake; call `reset` in `beforeEach`. */
export const playtestDb = createPlaytestDb();
