/**
 * Whether an open deck has room for one more copy of a card Scryfall sent.
 *
 * Format-rules context (still under `lib/deck`, see architecture.md), pure. It
 * counts as the store's `addCard` does, so a control can say an add would do
 * nothing before the player asks for it.
 *
 * @module deck/at-copy-limit
 */
import type { ScryfallCard } from "@/lib/scryfall/types";
import { commandZoneExceptions } from "./color-identity";
import { copiesCountedFor } from "./counted-copies";
import { deckCopyLimit } from "./multiples";
import type { Deck, DeckZone } from "./types";
import { cardsFromZoneSource } from "./zone-source";

/**
 * Whether the deck already holds as many copies of the card as it may, counted as `addCard`
 * counts them (`copiesCountedFor`): four in a constructed deck and its sideboard together
 * (CR 100.2a, CR 100.4a), one in a singleton deck, its command zone included (CR 903.5b), more
 * when the card's own text or the commander allows it (CR 903.5e). Considering is weighed alone.
 *
 * @param deck - the open deck
 * @param card - the card to add
 * @param zone - the zone it would go to
 */
export function isAtCopyLimit(
  deck: Deck,
  card: ScryfallCard,
  zone: DeckZone
): boolean {
  const limit = deckCopyLimit(
    { name: card.name, typeLine: card.type_line, oracleText: card.oracle_text },
    { format: deck.format, exceptions: commandZoneExceptions(deck) }
  );
  const counted = {
    cards: cardsFromZoneSource(deck),
    commander: deck.commander,
    partner: deck.partner,
  };
  return copiesCountedFor(counted, card.name, zone) >= limit;
}
