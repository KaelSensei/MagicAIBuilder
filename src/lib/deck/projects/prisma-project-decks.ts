/**
 * The player's decks as a project reads them, from PostgreSQL (I-113 slice 2).
 *
 * Deck analysis, Prisma adapter of `project-decks.ts`, read only. The identity is computed by the
 * statistics' own rule (`toPlayerStatsDeck`), from the deck's main build. Three queries at most
 * whatever the number of decks: the decks, their commanders, then every card of the decks that have
 * no commander yet, whose main deck gives the identity (I-60 requirement 3.3).
 *
 * @module deck/projects/prisma-project-decks
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { ALL_FORMATS } from "@/lib/deck/formats";
import { isCommanderFamily } from "@/lib/deck/player-stats";
import {
  CARD_COLUMNS,
  COMMANDER_ROWS,
  DECK_COLUMNS,
} from "@/lib/deck/player-stats-read";
import {
  toPlayerStatsDeck,
  type StoredStatsCard,
  type StoredStatsDeck,
} from "@/lib/deck/player-stats-rows";
import type { OwnedDeck, ProjectDecks } from "./project-decks";

const COMMANDER_FORMATS = ALL_FORMATS.filter(isCommanderFamily);

function ownedDecksOf(
  decks: readonly StoredStatsDeck[],
  cards: readonly (StoredStatsCard & { readonly deckId: string })[]
): readonly OwnedDeck[] {
  const cardsByDeck = Map.groupBy(cards, ({ deckId }) => deckId);
  return decks.flatMap((deck) => {
    const row = toPlayerStatsDeck({
      deck,
      cards: cardsByDeck.get(deck.id) ?? [],
      snapshotDates: [],
    });
    if (row === null) return [];
    const { deckId, commanders, colorIdentity, createdAt, mainCards } = row;
    return {
      deckId,
      name: deck.name,
      commanders,
      colorIdentity,
      createdAt,
      isCommanderDeck: isCommanderFamily(row.format),
      hasCards: commanders.length + mainCards.length > 0,
    };
  });
}

/** @param client - the application's Prisma client, or a test's */
export const prismaProjectDecks = (client: PrismaClient): ProjectDecks => ({
  async read(userId, pinnedDeckIds) {
    const decks = await client.deck.findMany({
      where: {
        userId,
        OR: [
          { format: { in: COMMANDER_FORMATS } },
          { id: { in: [...pinnedDeckIds] } },
        ],
      },
      select: DECK_COLUMNS,
    });
    const led = ownedDecksOf(
      decks,
      await client.deckCard.findMany({
        where: { deckId: { in: decks.map(({ id }) => id) }, ...COMMANDER_ROWS },
        select: CARD_COLUMNS,
      })
    );
    const leaderless = new Set(
      led
        .filter(({ commanders }) => commanders.length === 0)
        .map(({ deckId }) => deckId)
    );
    if (leaderless.size === 0) return led;
    const byTheirCards = ownedDecksOf(
      decks.filter(({ id }) => leaderless.has(id)),
      await client.deckCard.findMany({
        where: { deckId: { in: [...leaderless] } },
        select: CARD_COLUMNS,
      })
    );
    return [
      ...led.filter(({ deckId }) => !leaderless.has(deckId)),
      ...byTheirCards,
    ];
  },
});
