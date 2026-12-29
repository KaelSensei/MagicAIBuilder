/**
 * The `PublicDeckSearchStore` port on PostgreSQL, and the one call every deck write makes to it.
 *
 * Community context, I-75 slice 1. It costs a save two statements for a deck search does not list
 * (one read that finds nothing, one delete) and four for a listed one (deck, cards, owner, row).
 * The deck's own row is not locked here: a write of the deck holds it already.
 *
 * @module community/deck-search/prisma-public-deck-search-store
 */
import "server-only";
import { Prisma } from "@prisma/client";
import { PUBLIC_DECK } from "@/lib/community/moderation/public-content";
import type {
  DeckForSearch,
  PublicDeckSearchRow,
} from "./public-deck-search-row";
import type { PublicDeckSearchStore } from "./public-deck-search-store";
import { syncPublicDeckSearch } from "./sync-public-deck-search";

/** What the store needs of a Prisma transaction. */
export type SearchTransaction = Pick<
  Prisma.TransactionClient,
  "$queryRaw" | "deck" | "publicDeckSearch"
>;

/** The columns of the projection's source, all of them public or read by a fork (6.4). */
const DECK_FOR_SEARCH = {
  id: true,
  name: true,
  format: true,
  description: true,
  targetBracket: true,
  isPublic: true,
  listedInSearch: true,
  moderationState: true,
  seekingFeedback: true,
  isAIGenerated: true,
  forkedFromDeckId: true,
  commanderName: true,
  createdAt: true,
  updatedAt: true,
  userId: true,
  cards: {
    select: {
      name: true,
      colorIdentity: true,
      price: true,
      quantity: true,
      category: true,
      zone: true,
      isCommander: true,
      isPartner: true,
      isGameChanger: true,
      isBanned: true,
    },
  },
} as const satisfies Prisma.DeckSelect;

/**
 * The owners' states, their rows held until the transaction ends. `FOR SHARE` waits for a moderator
 * hiding the profile and makes the next one wait, while two saves of one player do not wait for each
 * other (https://www.postgresql.org/docs/16/explicit-locking.html#LOCKING-ROWS, read 2026-12-29).
 */
async function holdOwners(
  tx: SearchTransaction,
  ownerIds: readonly string[]
): Promise<ReadonlyMap<string, NonNullable<DeckForSearch["owner"]>>> {
  if (ownerIds.length === 0) return new Map();
  const owners = await tx.$queryRaw<
    { readonly id: string; readonly moderationState: string }[]
  >`
    SELECT "id", "moderationState" FROM "User"
    WHERE "id" IN (${Prisma.join([...ownerIds])})
    ORDER BY "id" FOR SHARE`;
  return new Map(owners.map((owner) => [owner.id, owner]));
}

/** The row as Prisma takes it, its list made mutable. */
function columnsOf(row: PublicDeckSearchRow) {
  return { ...row, cardNames: [...row.cardNames] };
}

/** One `INSERT … ON CONFLICT`, for the save of one deck. */
async function saveOne(
  tx: SearchTransaction,
  row: PublicDeckSearchRow,
  listedAt: Date
): Promise<void> {
  const columns = columnsOf(row);
  await tx.publicDeckSearch.upsert({
    where: { deckId: row.deckId },
    create: { ...columns, listedAt },
    update: columns,
    select: { deckId: true },
  });
}

/** Three statements whatever the number of rows, for a folder or a profile full of decks. */
async function saveSeveral(
  tx: SearchTransaction,
  rows: readonly PublicDeckSearchRow[],
  listedAt: Date
): Promise<void> {
  const where = { deckId: { in: rows.map(({ deckId }) => deckId) } };
  const stored = await tx.publicDeckSearch.findMany({
    where,
    select: { deckId: true, listedAt: true },
  });
  const listed = new Map(stored.map((row) => [row.deckId, row.listedAt]));
  await tx.publicDeckSearch.deleteMany({ where });
  await tx.publicDeckSearch.createMany({
    data: rows.map((row) => ({
      ...columnsOf(row),
      listedAt: listed.get(row.deckId) ?? listedAt,
    })),
  });
}

/**
 * The store on one transaction.
 *
 * @param tx - the transaction that wrote the decks or holds their rows
 */
export function prismaPublicDeckSearchStore(
  tx: SearchTransaction
): PublicDeckSearchStore {
  return {
    async readDecks(deckIds) {
      const decks = await tx.deck.findMany({
        // Spares the cards of a deck that has no row anyway: the rule itself is the pure function's.
        where: {
          id: { in: [...deckIds] },
          ...PUBLIC_DECK,
          listedInSearch: true,
        },
        select: DECK_FOR_SEARCH,
      });
      const ownerIds = new Set(decks.flatMap(({ userId }) => userId ?? []));
      const owners = await holdOwners(tx, [...ownerIds]);
      return decks.map(({ userId, ...deck }) => ({
        ...deck,
        owner: owners.get(userId ?? "") ?? null,
      }));
    },

    readRows: (deckIds) =>
      tx.publicDeckSearch.findMany({
        where: { deckId: { in: [...deckIds] } },
      }),

    save: ([row, ...others], listedAt) => {
      if (row === undefined) return Promise.resolve();
      return others.length === 0
        ? saveOne(tx, row, listedAt)
        : saveSeveral(tx, [row, ...others], listedAt);
    },

    async remove(deckIds) {
      await tx.publicDeckSearch.deleteMany({
        where: { deckId: { in: [...deckIds] } },
      });
    },
  };
}

/**
 * Brings the search rows of decks in step with what the transaction just wrote: the last call of
 * every transaction that writes a `Deck` or a `DeckCard` (I-75 8.5).
 *
 * @param tx - the transaction of the write
 * @param deckIds - the decks written; none sends no statement
 * @throws when a statement fails, which undoes the write with it
 */
export async function syncDeckSearchRows(
  tx: SearchTransaction,
  deckIds: readonly string[]
): Promise<void> {
  if (deckIds.length === 0) return;
  await syncPublicDeckSearch(
    prismaPublicDeckSearchStore(tx),
    deckIds,
    new Date()
  );
}
