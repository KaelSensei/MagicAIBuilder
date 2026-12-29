/**
 * The deck a playtest of a saved version deals (I-07, US-07-14-02).
 *
 * Deck-building context, pure and browser side. The playtest reads a whole
 * `Deck`, while a snapshot stores the card rows only, so the version's cards
 * take the place of the open deck's and every setting stays the deck's own.
 * The result is for the game alone: it is never handed to the deck store, so
 * nothing of it can be saved.
 *
 * @module deck/saved-version-deck
 */
import type { ApiDeckCard } from "@/lib/db/deck-api";
import type { PlayableSnapshotCard } from "./snapshot-played-cards";
import { apiCardToDeckCard, partitionApiCards } from "./store-factories";
import type { Deck } from "./types";

/**
 * One saved card as the deck API would send its row. The columns the snapshot
 * route keeps back or a game does not read (the private note, the price, the
 * ban and Game Changer flags) are blank, and `index` gives each row an id of
 * its own: the game finds a card by its id, and the stored one is not sent.
 */
function savedRow(card: PlayableSnapshotCard, index: number): ApiDeckCard {
  return {
    ...card,
    id: `saved-${index}`,
    deckId: "",
    colorIdentity: [...card.colorIdentity],
    isGameChanger: false,
    isBanned: false,
    price: null,
    priceEur: null,
    artCropUri: "",
    notes: null,
    zone: "main",
  };
}

/**
 * Builds the deck to deal from a saved version.
 *
 * The companion and the cards held outside the game are not among the cards a
 * version plays (CR 702.139a, CR 100.4), so the deck has none.
 *
 * @param deck - The open deck, for its name, format and target bracket, which
 *   a snapshot does not store; it is not changed.
 * @param cards - The cards the version plays, as the snapshot route answers them.
 * @returns A new deck holding the version's cards.
 */
export function savedVersionDeck(
  deck: Deck,
  cards: readonly PlayableSnapshotCard[]
): Deck {
  const { commanderCard, partnerCard, deckCards } = partitionApiCards(
    cards.map((card, index) => savedRow(card, index))
  );
  return {
    ...deck,
    commander: commanderCard && apiCardToDeckCard(commanderCard),
    partner: partnerCard && apiCardToDeckCard(partnerCard),
    companion: null,
    cards: deckCards.map(apiCardToDeckCard),
    maybeboard: [],
    cardRowCount: cards.length,
  };
}
