/**
 * Scryfall's reversible cards: one card printed on both sides, such as many Secret Lair Drop
 * printings.
 *
 * Card data, pure. Scryfall names such a printing twice (`Sol Ring // Sol Ring`) and gives its
 * type line, mana value and text on its sides only (recorded in `fixtures/catalog-cards-v1.ts`),
 * although `ScryfallCard` says the first two are always sent.
 *
 * @module scryfall/reversible
 */
import type { ScryfallCard } from "./types";

/**
 * A reversible card as its front side prints it, so that a deck takes it as the card it is: under
 * the name the copy limit counts by (CR 100.2a, CR 903.5b), with its type line.
 *
 * @param card - a card as Scryfall sends it
 * @returns the front side as a one-sided card in the same printing; any other card unchanged
 */
export function frontOfReversible(card: ScryfallCard): ScryfallCard {
  const { card_faces: sides, ...printing } = card;
  const front = sides?.[0];
  if (card.layout !== "reversible_card" || !front) return card;
  return {
    ...printing,
    ...front,
    layout: "normal",
    type_line: front.type_line ?? "",
    cmc: front.cmc ?? 0,
  };
}
