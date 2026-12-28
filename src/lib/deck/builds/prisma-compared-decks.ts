/**
 * A player's decks as the search for near duplicates reads them, in PostgreSQL (I-55 2.4).
 *
 * Deck building, Prisma adapter of `ComparedDecks` in `find-near-duplicates.ts`. It names no build:
 * a deck is compared by its main build, whose cards are the deck's own rows.
 *
 * @module deck/builds/prisma-compared-decks
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import type { ComparedDecks } from "./find-near-duplicates";

/** @param client - the application's Prisma client */
export function prismaComparedDecks(
  client: Pick<PrismaClient, "deck" | "deckCard">
): ComparedDecks {
  return {
    lastEdited: async (userId, limit) => {
      const rows = await client.deck.findMany({
        where: { userId },
        // The id breaks a tie, as in the deck list.
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        take: limit,
        select: {
          id: true,
          name: true,
          format: true,
          cards: {
            where: { OR: [{ isCommander: true }, { isPartner: true }] },
            select: { name: true },
          },
        },
      });
      return rows.map(({ cards, ...deck }) => ({
        ...deck,
        commanders: cards.map(({ name }) => name),
      }));
    },
    mainDeckRows: (userId, deckIds) =>
      client.deckCard.findMany({
        where: { zone: "main", deckId: { in: [...deckIds] }, deck: { userId } },
        select: {
          deckId: true,
          name: true,
          quantity: true,
          zone: true,
          isCommander: true,
          isPartner: true,
          category: true,
        },
      }),
  };
}
