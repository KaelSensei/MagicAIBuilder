/**
 * Checks the cards of a completion again when they are written (I-76 slice 8): the page chose them
 * after the server's proposal, and the collection, the deck or the card data may have changed since.
 *
 * Deck building, server. It applies the proposal's own rule (`misfitsAmong`) to the cards. Not responsible for: the
 * ownership of the deck, which the route checks first; the deck's version, which the write names, so
 * the deck read here is the one it commits on; two-card combos; or a whole proposal
 * (`completion-change-set.ts`).
 *
 * @module deck/completion-write-check
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import { misfitsAmong } from "./completion-fit";
import { ownedPrintings } from "./owned-printings";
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
  return misfitsAmong(cards, deck).length === 0 ? "allowed" : "refused";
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
  const printings = await ownedPrintings(userId, ids);
  return ids.every((id) => printings.has(id))
    ? currentDeckOf(columns, cards)
    : null;
}
