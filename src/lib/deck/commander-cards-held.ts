/**
 * The cards of a given list that a player's Commander decks hold (I-48 slice 4).
 *
 * Deck-building context, Prisma adapter. One query, whatever the number of decks. The sideboard
 * and Considering are left out: they are not part of a Commander deck. Not responsible for the
 * session, nor for what holding a card means.
 *
 * @module deck/commander-cards-held
 */
import { prisma } from "@/lib/db/prisma";

/** One held card and its deck. */
export interface CommanderCardHeld {
  readonly deckId: string;
  readonly deckName: string;
  readonly deckCreatedAt: Date;
  readonly name: string;
  readonly isCompanion: boolean;
}

/**
 * @param userId - the signed-in account's id
 * @param names - exact Oracle names
 * @returns the held cards, the decks last changed first
 * @throws When the database cannot be read
 */
export async function findCommanderCardsHeld(
  userId: string,
  names: readonly string[]
): Promise<readonly CommanderCardHeld[]> {
  const rows = await prisma.deckCard.findMany({
    where: {
      deck: { userId, format: "commander" },
      zone: "main",
      name: { in: [...names] },
    },
    select: {
      name: true,
      category: true,
      deck: { select: { id: true, name: true, createdAt: true } },
    },
    orderBy: [{ deck: { updatedAt: "desc" } }, { id: "asc" }],
  });
  return rows.map(({ name, category, deck }) => ({
    deckId: deck.id,
    deckName: deck.name,
    deckCreatedAt: deck.createdAt,
    name,
    isCompanion: category === "companion",
  }));
}
