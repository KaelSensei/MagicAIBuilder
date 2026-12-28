/**
 * Card names as a language model writes them, without the printing it may add: "Sol Ring (C21) 263"
 * is Sol Ring (I-57 requirement 3.4). The model never picks a printing: the player's rule does,
 * and without this the name is one Scryfall does not know, so the card was lost.
 *
 * AI copilot, pure. The printing is read as a decklist line's is (`deck/line-printing.ts`). Not
 * responsible for telling whether the card exists.
 *
 * @module ai/model-card-name
 */
import { splitPrinting } from "@/lib/deck/line-printing";

/** @returns the name alone, trimmed */
export const cardNameOf = (written: string): string =>
  splitPrinting(written.trim()).name;

/** A deck as the build prompt asks for it. */
interface NamedDeck<Card extends { readonly name: string }> {
  readonly commander: string;
  readonly partner: string | null;
  readonly cards: readonly Card[];
}

/** @returns the same deck, every card under its name alone */
export function withCardNamesOnly<Card extends { readonly name: string }>({
  commander,
  partner,
  cards,
}: NamedDeck<Card>) {
  return {
    commander: cardNameOf(commander),
    partner: partner && cardNameOf(partner),
    cards: cards.map((card) => ({ ...card, name: cardNameOf(card.name) })),
  };
}
