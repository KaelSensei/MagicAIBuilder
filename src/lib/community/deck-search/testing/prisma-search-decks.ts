/**
 * Players and decks on a throwaway PostgreSQL, for the tests of the search rows.
 *
 * Community context, deck search (test support).
 *
 * @module community/deck-search/testing/prisma-search-decks
 */
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { DeckForSearch } from "@/lib/community/deck-search/public-deck-search-row";

/** Builders that store what they build; `removePlayers` deletes all of it. */
export function prismaSearchDecks(client: PrismaClient) {
  const players: string[] = [];

  async function seedPlayer(moderationState: "visible" | "hidden" = "visible") {
    const { id } = await client.user.create({
      data: {
        email: `${randomUUID()}@public-deck-search.test`,
        moderationState,
      },
    });
    players.push(id);
    return id;
  }

  /**
   * Stores a deck under an id of its own, without its search row.
   *
   * @param userId - its owner; by default a new player in the state `owner` says
   * @returns the deck as stored
   */
  async function seedDeck(
    { id: _id, owner, cards, ...deck }: DeckForSearch,
    userId?: string
  ): Promise<DeckForSearch> {
    const moderationState =
      owner?.moderationState === "hidden" ? "hidden" : "visible";
    const ownerId = userId ?? (await seedPlayer(moderationState));
    const { id } = await client.deck.create({
      data: {
        ...deck,
        moderationState:
          deck.moderationState === "hidden" ? "hidden" : "visible",
        userId: ownerId,
        cards: {
          create: cards.map((card) => ({
            ...card,
            colorIdentity: [...card.colorIdentity],
            scryfallId: randomUUID(),
          })),
        },
      },
    });
    return { ...deck, id, owner: { id: ownerId, moderationState }, cards };
  }

  async function removePlayers(): Promise<void> {
    await client.decision.deleteMany({ where: { authorId: { in: players } } });
    await client.user.deleteMany({ where: { id: { in: players } } });
  }

  return { seedPlayer, seedDeck, removePlayers };
}
