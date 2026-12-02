/**
 * The PostgreSQL adapter of the commitment row port, and the read the
 * commitment route calls (I-16 slice 6).
 *
 * Collection context, infrastructure. Both queries filter on the player's id:
 * deck rows through their deck's owner, collection rows through their own
 * `userId`. Each selects only the columns the index reads, never a whole row
 * (security rule 4).
 *
 * @module collection/prisma-commitment-rows
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { CommitmentIndex } from "./commitment-index";
import {
  loadCommitmentIndex,
  type CommitmentRowRepository,
} from "./load-commitment-index";

/** The Prisma client members this adapter calls. */
type CommitmentRowsClient = Pick<PrismaClient, "deckCard" | "collectionCard">;

/** The deck-row columns that decide a commitment, with the deck's name. */
const DECK_ROW_SELECT = {
  deckId: true,
  quantity: true,
  zone: true,
  isCommander: true,
  isPartner: true,
  category: true,
  scryfallId: true,
  deck: { select: { name: true } },
} as const satisfies Prisma.DeckCardSelect;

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
      const [cards, collection] = await Promise.all([
        client.deckCard.findMany({
          where: { deck: { userId } },
          select: DECK_ROW_SELECT,
        }),
        client.collectionCard.findMany({
          where: { userId },
          select: COLLECTION_ROW_SELECT,
        }),
      ]);
      return {
        decks: cards.map(({ deck, ...row }) => ({
          ...row,
          deckName: deck.name,
        })),
        collection,
      };
    },
  };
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
