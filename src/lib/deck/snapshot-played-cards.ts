/**
 * The cards of a saved snapshot that are played: what a player compares the
 * deck with to see what changed since the list was saved (I-82).
 *
 * Deck-building context, pure. A snapshot stores whole card rows, private
 * notes included; this reader is the allowlist of what leaves the server for a
 * comparison, so a column added to the rows stays out until it is named here.
 *
 * @module deck/snapshot-played-cards
 */
import type { ComparableDeckCard } from "./comparison";
import { playedDeckCards } from "./played-deck-cards";
import { restoredDeckCards } from "./snapshot-restore";
import { partitionApiCards } from "./store-factories";

/** One played card of a snapshot: all a card comparison reads, and nothing private. */
export type PlayedSnapshotCard = Pick<
  ComparableDeckCard,
  "name" | "quantity" | "colorIdentity"
>;

/**
 * Reads the played cards of a stored snapshot: the commander, the partner,
 * then the main deck, by the rule the builder counts and prices the open deck
 * with (`playedDeckCards`), so an unchanged deck shows no change.
 *
 * CR 903.5a: the commander counts among the deck's cards. CR 100.4: a
 * sideboard is held outside the deck, and Considering is a shortlist, not a
 * game zone. CR 702.139a: a companion starts outside the game.
 *
 * @param deckId - The deck that owns the snapshot.
 * @param cardList - `DeckSnapshot.cardList` JSON.
 * @returns The played cards, reduced to their public columns.
 * @throws when the stored list cannot be read as a list of cards.
 */
export function playedSnapshotCards(
  deckId: string,
  cardList: unknown
): readonly PlayedSnapshotCard[] {
  const { commanderCard, partnerCard, deckCards } = partitionApiCards(
    restoredDeckCards(deckId, cardList)
  );
  return playedDeckCards({
    commander: commanderCard,
    partner: partnerCard,
    cards: deckCards,
  }).map(({ name, quantity, colorIdentity }) => ({
    name,
    quantity,
    colorIdentity,
  }));
}
