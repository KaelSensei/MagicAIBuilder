/**
 * Reads a player's statistics from the database, for one year or over all
 * their decks (I-60 slice 2 and requirement 3.1,
 * `docs/product/specs/i60-player-stats-and-year-in-review.md`).
 *
 * Deck analysis, Prisma adapter. Every query is scoped to the player: their
 * decks by `userId`, then the cards and snapshots of those decks only, so
 * another account's decks cannot come back (requirement 1.5). A deleted deck
 * has no row, so it is simply absent (3.7). Snapshot dates come from
 * `DeckSnapshot.createdAt`; the card lists they hold are not read.
 *
 * Cards are read only where a figure counts them (#1856). For a year: every
 * card of the active Commander-family decks, and the commander rows of the
 * others, in five queries whatever the number of decks: the account, the
 * decks, the snapshot dates, then the two card reads. For all decks: every
 * card of every Commander-family deck and no other, in three queries (the
 * account, the decks, the cards), so the rows grow with those decks.
 *
 * Not a snapshot read: the queries run in separate steps, so a deck saved
 * while the read runs may show either version. A read-only page needs no
 * stronger guarantee.
 *
 * @module deck/player-stats-read
 */
import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isDeckFormat } from "./formats";
import {
  countsDeckCards,
  isCommanderFamily,
  type PlayerStatsDeck,
  type StatsDeckContents,
  type StatsWindow,
} from "./player-stats";
import {
  buildAllDecksReport,
  buildPlayerStatsReport,
  parseStatsScope,
  parseStatsYear,
  statsWindowOf,
  statsYears,
  type PlayerStatsReport,
  type StatsDeckName,
} from "./player-stats-report";
import {
  toPlayerStatsDeck,
  type StoredStatsCard,
  type StoredStatsDeck,
} from "./player-stats-rows";

/** The deck columns the statistics and the bracket shift (`bracket-shift-read.ts`) read. */
export const DECK_COLUMNS = {
  id: true,
  name: true,
  format: true,
  targetBracket: true,
  manualBracket: true,
  pairingType: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.DeckSelect;

/** Every card column the builder's mapping reads (`apiCardToDeckCard`). */
export const CARD_COLUMNS = {
  id: true,
  deckId: true,
  scryfallId: true,
  name: true,
  manaCost: true,
  cmc: true,
  typeLine: true,
  oracleText: true,
  power: true,
  toughness: true,
  colorIdentity: true,
  isGameChanger: true,
  isBanned: true,
  price: true,
  priceEur: true,
  imageUri: true,
  artCropUri: true,
  category: true,
  quantity: true,
  isCommander: true,
  isPartner: true,
  notes: true,
  zone: true,
} as const satisfies Prisma.DeckCardSelect;

/**
 * The rows that fill the commander and partner slots: the same rows
 * `isCommanderRow` and `commandSlotOf` place there, so the commanders read
 * from them match a read of every card. CR 702.124a: a partner ability lets
 * a deck have two commanders, so both rows name the commander.
 */
export const COMMANDER_ROWS = {
  OR: [{ isCommander: true }, { isPartner: true }],
} as const satisfies Prisma.DeckCardWhereInput;

/** What the caller asks for. */
export interface PlayerStatsQuery {
  /** The signed-in account's id, as `requireAuth` or `readViewerId` resolved it */
  readonly userId: string;
  /** The `scope` query value: which decks to count, or null for a year's active decks */
  readonly scope: string | null;
  /** The `year` query value, or null for the current year; checked, then unused, under all decks */
  readonly year: string | null;
  /** The request time, which sets the current year */
  readonly now: Date;
}

/** The report, or why there is none. */
export type PlayerStatsReadResult =
  | { readonly kind: "found"; readonly report: PlayerStatsReport }
  | { readonly kind: "invalid-year" }
  | { readonly kind: "invalid-scope" }
  | { readonly kind: "no-account" };

/**
 * Reads and counts the player's statistics: one year's active decks, or every
 * deck they have (requirement 3.1).
 *
 * @param query - the player, the decks and the year asked for, and the request time
 * @returns the report; `invalid-scope` for an unknown choice of decks;
 *   `invalid-year` for a year outside the current one and the account's first;
 *   `no-account` when the account is gone
 * @throws When the database cannot be read
 */
export async function readPlayerStatsReport(
  query: PlayerStatsQuery
): Promise<PlayerStatsReadResult> {
  const scope = parseStatsScope(query.scope);
  if (scope === null) return { kind: "invalid-scope" };

  const account = await prisma.user.findUnique({
    where: { id: query.userId },
    select: { createdAt: true },
  });
  if (account === null) return { kind: "no-account" };

  const years = statsYears(account.createdAt, query.now);
  const year = parseStatsYear(query.year, years);
  if (year === null) return { kind: "invalid-year" };

  switch (scope) {
    case "active": {
      const read = await readStatsRows(query.userId, statsWindowOf(year));
      const report = buildPlayerStatsReport({ year, years, ...read });
      return { kind: "found", report };
    }
    case "all": {
      const read = await readAllDecksRows(query.userId);
      return { kind: "found", report: buildAllDecksReport({ years, ...read }) };
    }
    default: {
      const unreachable: never = scope;
      return unreachable;
    }
  }
}

/** What a read hands to the counting: the deck names, and the rows `Row` holds. */
interface StatsRows<Row> {
  readonly decks: readonly StatsDeckName[];
  readonly rows: readonly Row[];
}

/**
 * Every deck of the player and the cards a figure counts: all the cards of
 * the Commander-family decks, and none of the others, whose format is all that
 * counts (requirement 3.2). No date is compared, so no snapshot is read.
 */
async function readAllDecksRows(
  userId: string
): Promise<StatsRows<StatsDeckContents>> {
  const decks = await readDecks(userId);
  const cards = await prisma.deckCard.findMany({
    where: {
      deckId: {
        in: decks
          .filter(
            ({ format }) => isDeckFormat(format) && isCommanderFamily(format)
          )
          .map((deck) => deck.id),
      },
    },
    select: CARD_COLUMNS,
  });
  return {
    decks: namesOf(decks),
    rows: toRows({ decks, cards, snapshotDatesOf: () => [] }),
  };
}

/** The deck columns of every deck the player has. */
function readDecks(userId: string): Promise<readonly StoredStatsDeck[]> {
  return prisma.deck.findMany({ where: { userId }, select: DECK_COLUMNS });
}

/** The decks' ids and names, which label the links behind each figure. */
function namesOf(decks: readonly StoredStatsDeck[]): readonly StatsDeckName[] {
  return decks.map(({ id, name }) => ({ id, name }));
}

/** The stored rows one read gathered. */
interface GatheredRows {
  readonly decks: readonly StoredStatsDeck[];
  readonly cards: readonly StoredStatsCard[];
  readonly snapshotDatesOf: (deckId: string) => readonly Date[];
}

/** The rows the counting reads; a deck of a format this build does not know has none. */
function toRows(gathered: GatheredRows): readonly PlayerStatsDeck[] {
  const cardsByDeck = groupByDeck(gathered.cards);
  return gathered.decks.flatMap((deck) => {
    const row = toPlayerStatsDeck({
      deck,
      cards: cardsByDeck.get(deck.id) ?? [],
      snapshotDates: gathered.snapshotDatesOf(deck.id),
    });
    return row === null ? [] : [row];
  });
}

/**
 * The player's deck names and the rows a year's counting reads, every deck of
 * theirs included. A deck whose cards no figure counts (`countsDeckCards`)
 * comes with its commander and partner rows only: its row names its
 * commanders exactly, and its main cards, colour identity and bracket
 * estimate stay partial, which no figure reads.
 */
async function readStatsRows(
  userId: string,
  window: StatsWindow
): Promise<StatsRows<PlayerStatsDeck>> {
  const decks = await readDecks(userId);
  const snapshotDates = await readSnapshotDates(decks.map((deck) => deck.id));
  const datesOf = (deckId: string) => snapshotDates.get(deckId) ?? [];
  const countedIds = new Set(
    decks
      .filter((deck) => countsCardsOf(deck, datesOf(deck.id), window))
      .map((deck) => deck.id)
  );
  const cards = await readStatsCards({
    everyCard: decks.filter((deck) => countedIds.has(deck.id)),
    commandersOnly: decks.filter((deck) => !countedIds.has(deck.id)),
  });
  return {
    decks: namesOf(decks),
    rows: toRows({ decks, cards, snapshotDatesOf: datesOf }),
  };
}

/** When each snapshot of the decks was taken, by deck. */
async function readSnapshotDates(
  deckIds: readonly string[]
): Promise<ReadonlyMap<string, readonly Date[]>> {
  const snapshots = await prisma.deckSnapshot.findMany({
    where: { deckId: { in: [...deckIds] } },
    select: { deckId: true, createdAt: true },
  });
  return new Map(
    [...groupByDeck(snapshots)].map(([deckId, rows]) => [
      deckId,
      rows.map((snapshot) => snapshot.createdAt),
    ])
  );
}

/** Whether a figure counts the stored deck's cards; never for a format this build does not know. */
function countsCardsOf(
  deck: StoredStatsDeck,
  snapshotDates: readonly Date[],
  window: StatsWindow
): boolean {
  if (!isDeckFormat(deck.format)) return false;
  return countsDeckCards(
    { ...deck, format: deck.format, snapshotDates },
    window
  );
}

/** The decks whose every card is read, and the decks whose commanders alone are. */
interface StatsCardScopes {
  readonly everyCard: readonly StoredStatsDeck[];
  readonly commandersOnly: readonly StoredStatsDeck[];
}

/**
 * The card rows the counting needs, in two queries whatever the number of
 * decks: every card of the decks a figure counts, and the commander and
 * partner rows of the others, which say whether a commander is new.
 */
async function readStatsCards(
  scopes: StatsCardScopes
): Promise<readonly StoredStatsCard[]> {
  const idsOf = (decks: readonly StoredStatsDeck[]) =>
    decks.map((deck) => deck.id);
  const [everyCard, commanders] = await Promise.all([
    prisma.deckCard.findMany({
      where: { deckId: { in: idsOf(scopes.everyCard) } },
      select: CARD_COLUMNS,
    }),
    prisma.deckCard.findMany({
      where: {
        deckId: { in: idsOf(scopes.commandersOnly) },
        ...COMMANDER_ROWS,
      },
      select: CARD_COLUMNS,
    }),
  ]);
  return [...everyCard, ...commanders];
}

/** Rows grouped by the deck they belong to, in their order. */
function groupByDeck<Row extends { readonly deckId: string }>(
  rows: readonly Row[]
): ReadonlyMap<string, readonly Row[]> {
  const byDeck = new Map<string, Row[]>();
  for (const row of rows) {
    const group = byDeck.get(row.deckId) ?? [];
    group.push(row);
    byDeck.set(row.deckId, group);
  }
  return byDeck;
}
