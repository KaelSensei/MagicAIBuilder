/**
 * The cards of a saved snapshot that are played: what a player compares the
 * deck with to see what changed since the list was saved (I-82), and what a
 * playtest of that version deals (I-07, US-07-14-02).
 *
 * Deck-building context, pure. A snapshot stores whole card rows, private
 * notes included; this reader is the allowlist of what leaves the server, so
 * a column added to the rows stays out until it is named here.
 *
 * @module deck/snapshot-played-cards
 */
import { cardCategoryOf } from "./card-category";
import type { ComparableDeckCard } from "./comparison";
import { playedDeckCards } from "./played-deck-cards";
import { restoredDeckCards } from "./snapshot-restore";
import { partitionApiCards } from "./store-factories";
import type { DeckCard } from "./types";

/** One played card of a snapshot: all a card comparison reads, and nothing private. */
export type PlayedSnapshotCard = Pick<
  ComparableDeckCard,
  "name" | "quantity" | "colorIdentity"
>;

/**
 * One played card of a snapshot with what a game deals and shows: its card
 * text, its image, the category the keep advice reads, and whether it starts
 * in the command zone (CR 903.6). No private note, and no price.
 */
export type PlayableSnapshotCard = PlayedSnapshotCard &
  Readonly<
    Pick<
      DeckCard,
      "manaCost" | "cmc" | "typeLine" | "oracleText" | "imageUri" | "category"
    >
  > & {
    readonly scryfallId: string;
    readonly isCommander: boolean;
    readonly isPartner: boolean;
  };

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
 * @returns The played cards, reduced to the columns named here.
 * @throws when the stored list cannot be read as a list of cards.
 */
export function playedSnapshotCards(
  deckId: string,
  cardList: unknown
): readonly PlayableSnapshotCard[] {
  const { commanderCard, partnerCard, deckCards } = partitionApiCards(
    restoredDeckCards(deckId, cardList)
  );
  return playedDeckCards({
    commander: commanderCard,
    partner: partnerCard,
    cards: deckCards,
  }).map((card) => ({
    name: card.name,
    quantity: card.quantity,
    colorIdentity: card.colorIdentity,
    scryfallId: card.scryfallId,
    manaCost: card.manaCost,
    cmc: card.cmc,
    typeLine: card.typeLine,
    oracleText: card.oracleText,
    imageUri: card.imageUri,
    category: cardCategoryOf(card.category),
    isCommander: card.isCommander,
    isPartner: card.isPartner,
  }));
}
