/**
 * In-memory Prisma tables behind recorded playtests (one deck, its cards,
 * snapshots and sessions), so tests can follow a run to the stored rows.
 * Supports `where` by equality, `in`, `notIn` and `OR`, `orderBy` on
 * `createdAt` and `take`; `select` and `include` are ignored, and a deck comes
 * back with its cards. Card rows can be deleted and created in bulk, the
 * deck's commander columns updated and a snapshot deleted, as a snapshot
 * restore and delete do. The deck may have builds, and the one raw query
 * answered is the read of the builds its snapshots were played as.
 */
import { noDeckToList, noSearchRow } from "@/test/no-search-row";
import {
  changeColumns,
  type BuildChangeColumns,
} from "@/lib/deck/builds/stored-change";
import type { BuildChangeWithCard } from "@/lib/deck/builds/build-rows";
import { isRecord } from "@/lib/guards";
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
  readonly priceEur: number | null;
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

/** A build of the deck, with its changes as the tables hold them. */
interface FakeBuild {
  readonly id: string;
  readonly name: string;
  readonly changes: readonly BuildChangeColumns[];
}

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
    priceEur: null,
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
 * Whether a column satisfies its filter. As in SQL, NULL is neither in a list
 * nor outside it.
 */
function satisfies(column: unknown, filter: unknown): boolean {
  if (!isRecord(filter)) return column === filter;
  const { in: inside, notIn: outside } = filter;
  if (Array.isArray(inside)) return inside.includes(column);
  if (Array.isArray(outside)) {
    return column !== null && !outside.includes(column);
  }
  throw new Error("The fake does not know this filter");
}

/**
 * @param row - Stored row.
 * @param where - Filter; undefined values are ignored, as Prisma does.
 * @returns Whether the row satisfies every filter field.
 */
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (key === "OR" && Array.isArray(value)) {
      return value.some((either) => matches(row, either));
    }
    return satisfies(row[key], value);
  });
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
  let builds: readonly FakeBuild[] = [];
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
    ...noSearchRow,
    deck: {
      ...noDeckToList,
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
          if (!matches(deck, where))
            throw new Error("Record to update not found.");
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
      update: ({ where, data }: FindArgs & CreateArgs) =>
        prismaQuery(() => {
          const [found] = find(snapshots, { where });
          // Prisma rejects an update that matches no row (P2025).
          if (!found) throw new Error("Record to update not found.");
          const written: FakeSnapshot = {
            ...found,
            cardList: asStoredJson(data.cardList),
            commander: nullableText(data.commander),
            cardCount: count(data.cardCount, found.cardCount),
          };
          snapshots = snapshots.map((row) => (row === found ? written : row));
          return written;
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
      /** Counts by `snapshotId`, the only grouping asked for. */
      groupBy: ({ where }: FindArgs) => {
        const games = new Map<string | null, number>();
        for (const { snapshotId } of find(sessions, { where })) {
          games.set(snapshotId, (games.get(snapshotId) ?? 0) + 1);
        }
        return Promise.resolve(
          [...games].map(([snapshotId, _all]) => ({
            snapshotId,
            _count: { _all },
          }))
        );
      },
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
    deckBuild: {
      /** One build of the deck, whole: its deck, its cards and its changes. */
      findFirst: ({ where = {} }: FindArgs) => {
        const build = builds.find(({ id }) => id === where.id);
        if (!build || !isRecord(where.deck) || !matches(deck, where.deck)) {
          return Promise.resolve(null);
        }
        const { id, name, changes } = build;
        const at = new Date(Date.UTC(2026, 10, 9));
        return Promise.resolve({
          id,
          name,
          slug: id,
          description: null,
          position: 0,
          targetBracket: null,
          manualBracket: null,
          createdAt: at,
          updatedAt: at,
          reviewedSnapshotId: null,
          _count: { changes: changes.length },
          changes: [...changes],
          deck: {
            name: "Playtested",
            format: "commander",
            version: deck.version,
            targetBracket: 3,
            manualBracket: null,
            cards: [...cards],
          },
        });
      },
      findMany: ({ where = {} }: FindArgs) =>
        Promise.resolve(
          isRecord(where.deck) && matches(deck, where.deck)
            ? builds.map(({ id, name }) => ({ id, name }))
            : []
        ),
    },
    /** `"cardList" #> '{0,build}'` of each snapshot of the deck that has one. */
    $queryRaw: (_sql: TemplateStringsArray, deckId: string) =>
      Promise.resolve(
        find(snapshots, { where: { deckId } }).flatMap(({ id, cardList }) => {
          const first: unknown = Array.isArray(cardList) ? cardList[0] : null;
          return isRecord(first) && first.build !== undefined
            ? [{ id, build: first.build }]
            : [];
        })
      ),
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
      builds = [];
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
    /** Stores a build of the deck, or the same one with other changes. */
    saveBuild(
      { id, name }: Pick<FakeBuild, "id" | "name">,
      changes: readonly BuildChangeWithCard[]
    ): void {
      builds = [
        ...builds.filter((build) => build.id !== id),
        { id, name, changes: changes.map(changeColumns) },
      ];
    },
    /** Deletes a build, as its route does. */
    deleteBuild(buildId: string): void {
      builds = builds.filter(({ id }) => id !== buildId);
    },
    /** @returns Every stored snapshot, oldest first. */
    snapshots: (): readonly FakeSnapshot[] => [...snapshots],
    /** @returns Every stored session, oldest first. */
    sessions: (): readonly FakeSession[] => [...sessions],
  };
}

/** The shared fake; call `reset` in `beforeEach`. */
export const playtestDb = createPlaytestDb();
