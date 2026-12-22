/**
 * The counts of a shared deck, read from the share link's rows by the builder's own rules, so the
 * person who opens the link reads the numbers the deck's owner sees (B2-41).
 *
 * Deck analysis, pure. The command zone is read out of the rows as the builder reads it
 * (`partitionApiCards`), the played cards are chosen by `playedDeckCards` and counted by
 * `countPlayedCards`: `computeDeckStats` goes through the same three rules.
 * Not responsible for: the mana curve's rows (`shared-deck-curve-cards.ts`), or which cards the
 * page lists. It lists the Sideboard and Considering too, which these counts leave out.
 *
 * @module deck/shared-deck-counts
 */
import { playedDeckCards } from "./played-deck-cards";
import { countPlayedCards, type PlayedDeckCounts } from "./played-deck-counts";
import type { ApiCard } from "./share-types";
import { sharedRowAsDeckCard } from "./shared-deck-curve-cards";
import { partitionApiCards } from "./store-factories";

/**
 * Counts the deck a share link opens: the commander, the partner and the main deck.
 *
 * CR 702.139a: a companion starts outside the game. CR 100.4: a sideboard is held outside the
 * deck, and Considering is the builder's shortlist. None of the three counts.
 *
 * @param cards - the deck's rows as the share link serves them, in every zone
 */
export function sharedDeckCounts(cards: readonly ApiCard[]): PlayedDeckCounts {
  const { commanderCard, partnerCard, deckCards } = partitionApiCards(cards);
  return countPlayedCards(
    playedDeckCards({
      commander: commanderCard && sharedRowAsDeckCard(commanderCard),
      partner: partnerCard && sharedRowAsDeckCard(partnerCard),
      cards: deckCards.map(sharedRowAsDeckCard),
    })
  );
}
