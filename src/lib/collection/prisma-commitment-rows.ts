/**
 * The PostgreSQL adapter of the commitment row port, and the read the
 * commitment route calls (I-16 slice 6).
 *
 * Collection context, infrastructure. Every query filters on the player's id.
 * The decks say in the same statement how many builds they have, so that a
 * player without any costs no other read. Each selects only the columns the
 * index reads, never a whole row (security rule 4).
 *
 * @module collection/prisma-commitment-rows
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isMissingTable } from "@/lib/db/prisma-errors";
import {
  BUILD_COUNT,
  readCountedBuilds,
} from "@/lib/deck/builds/prisma-counted-builds";
import type { CommitmentIndex } from "./commitment-index";
import {
  loadCommitmentIndex,
  type CommitmentRowRepository,
} from "./load-commitment-index";

/** The Prisma client members this adapter calls. */
type CommitmentRowsClient = Pick<
  PrismaClient,
  "deck" | "deckBuild" | "collectionCard"
>;

/** A deck's name, and the columns of its rows that decide a commitment or place a build's change. */
const DECK_SELECT = {
  id: true,
  name: true,
  cards: {
    select: {
      name: true,
      quantity: true,
      zone: true,
      isCommander: true,
      isPartner: true,
      category: true,
      scryfallId: true,
    },
  },
} as const satisfies Prisma.DeckSelect;

/** The collection-row columns the index adds up. */
const COLLECTION_ROW_SELECT = {
  scryfallId: true,
  quantity: true,
} as const satisfies Prisma.CollectionCardSelect;

/**
 * Builds the repository on a Prisma client.
 *
 * @param client - the client to read through: the app's, or a test's
 * @returns a repository that reads deck rows and collection rows side by side
 */
export function prismaCommitmentRows(
  client: CommitmentRowsClient
): CommitmentRowRepository {
  return {
    rowsOf: async (userId) => {
      const [stored, collection] = await Promise.all([
        decksOf(client, userId),
        client.collectionCard.findMany({
          where: { userId },
          select: COLLECTION_ROW_SELECT,
        }),
      ]);
      const decks = stored.flatMap(({ id: deckId, name: deckName, cards }) =>
        cards.map(({ name: _name, ...row }) => ({ deckId, deckName, ...row }))
      );
      const some = stored.filter(({ _count }) => _count.builds > 0);
      const builds = Map.groupBy(
        await readCountedBuilds(
          client,
          userId,
          some.map(({ id }) => id)
        ),
        ({ deckId }) => deckId
      );
      const withBuilds = some.map(({ id, name, cards }) => ({
        id,
        name,
        cards,
        builds: builds.get(id) ?? [],
      }));
      return { decks, collection, withBuilds };
    },
  };
}

/** The player's decks with their rows and their number of builds: none before the builds' table. */
async function decksOf(client: CommitmentRowsClient, userId: string) {
  const where = { userId };
  try {
    return await client.deck.findMany({
      where,
      select: { ...DECK_SELECT, _count: BUILD_COUNT },
    });
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    const decks = await client.deck.findMany({ where, select: DECK_SELECT });
    return decks.map((deck) => ({ ...deck, _count: { builds: 0 } }));
  }
}

/**
 * The signed-in player's commitment index, read from the app's database.
 *
 * @param userId - the session's user id
 * @returns the index, or `rejected` when a stored quantity is not a copy count
 * @throws when the database cannot be read
 */
export function readCommitmentIndex(userId: string): Promise<CommitmentIndex> {
  return loadCommitmentIndex(prismaCommitmentRows(prisma), userId);
}
