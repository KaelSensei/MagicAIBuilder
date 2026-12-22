/**
 * Checks the cards of a completion again when they are written (I-76 slice 8): the page chose them
 * after the server's proposal, and the collection, the deck or the card data may have changed since.
 *
 * Deck building, server. It applies the proposal's own rule (`candidateRefusal`) to each card, in
 * the order of the write, beside the deck and the cards before it. Not responsible for: the
 * ownership of the deck, which the route checks first; the deck's version, which the write names, so
 * the deck read here is the one it commits on; or two-card combos (slice 9).
 *
 * @module deck/completion-write-check
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { withCard } from "./completion-ranking";
import { candidateRefusal } from "./legal-candidate";
import { CARD_COLUMNS, DECK_COLUMNS } from "./player-stats-read";
import { currentDeckOf } from "./player-stats-rows";
import type { Deck } from "./types";

/** A row a completion adds. */
export interface CompletionRow {
  readonly scryfallId: string;
  readonly typeLine: string;
}

/**
 * - `refused`: a card is not owned any more, or a rule keeps it out of the deck as it is now.
 * - `notChecked`: Scryfall gave no data for a card, so no rule could be read.
 */
export type CompletionWriteCheck = "allowed" | "refused" | "notChecked";

/**
 * @param deckId - a deck of the signed-in player
 * @param rows - the rows the write adds; basic lands are not judged, since the player is assumed to
 *   own them (6.2) and no copy limit applies to them (CR 903.5b)
 * @returns whether every card may still be written
 * @throws When the database cannot be read
 */
export async function checkCompletionWrite(
  deckId: string,
  rows: readonly CompletionRow[]
): Promise<CompletionWriteCheck> {
  const ids = rows
    .filter(({ typeLine }) => !typeLine.startsWith("Basic Land"))
    .map(({ scryfallId }) => scryfallId);
  if (ids.length === 0) return "allowed";

  const deck = await readOwnedDeck(deckId, ids);
  if (deck === null) return "refused";
  const read = await platformCardsFromCache.read([...new Set(ids)]);
  if (read.kind === "blocked") return "notChecked";
  const byId = new Map(
    read.cards.filter(isScryfallCard).map((card) => [card.id, card])
  );
  const cards = ids.flatMap((id) => byId.get(id) ?? []);
  if (cards.length < ids.length) return "notChecked";
  return allFit(cards, deck) ? "allowed" : "refused";
}

/** The deck, or null when its player no longer owns every one of these printings. */
async function readOwnedDeck(
  deckId: string,
  ids: readonly string[]
): Promise<Deck | null> {
  const stored = await prisma.deck.findUnique({
    where: { id: deckId },
    select: { ...DECK_COLUMNS, userId: true, cards: { select: CARD_COLUMNS } },
  });
  if (stored === null) return null;
  const { cards, userId, ...columns } = stored;
  // A completion proposes the printing the collection holds (8.3).
  const owned = await prisma.collectionCard.findMany({
    where: { userId, scryfallId: { in: [...ids] }, quantity: { gt: 0 } },
    select: { scryfallId: true },
  });
  const printings = new Set(owned.map(({ scryfallId }) => scryfallId));
  return ids.every((id) => printings.has(id))
    ? currentDeckOf(columns, cards)
    : null;
}

/** Each card is judged beside the ones before it, so two cannot share the last free place. */
function allFit(cards: readonly ScryfallCard[], deck: Deck): boolean {
  let completed = deck;
  for (const card of cards) {
    if (candidateRefusal(card, completed, deck.targetBracket) !== null) {
      return false;
    }
    completed = withCard(completed, card);
  }
  return true;
}
