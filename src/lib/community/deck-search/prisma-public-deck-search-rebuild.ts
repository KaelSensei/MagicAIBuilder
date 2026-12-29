/**
 * The decks a rebuild of the search rows goes through, on PostgreSQL.
 *
 * Community context, I-75 slice 1. Used by `scripts/rebuild-public-deck-search.ts` only.
 *
 * @module community/deck-search/prisma-public-deck-search-rebuild
 */
import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import { PUBLIC_DECK } from "@/lib/community/moderation/public-content";
import { prismaPublicDeckSearchStore } from "./prisma-public-deck-search-store";
import type { PublicDeckSearchRebuildSource } from "./rebuild-public-deck-search";

/** Prisma's own is five seconds; a batch reads the cards of all its decks. */
const TRANSACTION_TIMEOUT_MS = 30_000;

/** The source over `client`, one transaction a batch. */
export function prismaPublicDeckSearchRebuildSource(
  client: PrismaClient
): PublicDeckSearchRebuildSource {
  return {
    async deckIdsAfter(after, limit) {
      const decks = await client.deck.findMany({
        where: {
          OR: [PUBLIC_DECK, { searchRow: { isNot: null } }],
          ...(after === null ? {} : { id: { gt: after } }),
        },
        orderBy: { id: "asc" },
        take: limit,
        select: { id: true },
      });
      return decks.map(({ id }) => id);
    },

    holding: (deckIds, work) =>
      client.$transaction(
        async (tx) => {
          await tx.$executeRaw`
            SELECT 1 FROM "Deck" WHERE "id" IN (${Prisma.join([...deckIds])})
            ORDER BY "id" FOR NO KEY UPDATE`;
          return work(prismaPublicDeckSearchStore(tx));
        },
        { timeout: TRANSACTION_TIMEOUT_MS }
      ),
  };
}
