/**
 * Reads how the newest Commander announcement moved the bracket estimate of some of a player's
 * decks (I-48 slice 5).
 *
 * Deck analysis, Prisma adapter. One query, whatever the number of decks, with every card of each:
 * the estimate counts them all. Not responsible for choosing the decks, nor for the session.
 *
 * @module deck/bracket-shift-read
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { CARD_COLUMNS, DECK_COLUMNS } from "./player-stats-read";
import { bracketShiftOf, type BracketShift } from "./player-stats-rows";

/**
 * @param userId - the signed-in account's id; another account's deck is never read
 * @param deckIds - the decks to estimate
 * @returns the shifts by deck id; a deck that is gone or has no bracket is absent
 * @throws When the database cannot be read
 */
export async function findBracketShifts(
  userId: string,
  deckIds: readonly string[]
): Promise<ReadonlyMap<string, BracketShift>> {
  const decks = await prisma.deck.findMany({
    where: { userId, id: { in: [...deckIds] } },
    select: { ...DECK_COLUMNS, cards: { select: CARD_COLUMNS } },
  });
  return new Map(
    decks.flatMap(({ cards, ...deck }) => {
      const shift = bracketShiftOf(deck, cards);
      return shift === null ? [] : [[deck.id, shift] as const];
    })
  );
}
