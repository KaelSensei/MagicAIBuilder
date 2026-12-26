/**
 * A sample deck as the player's own working copy (I-39 requirement 4.3).
 *
 * Identity (first run), pure. It builds a new deck from the sealed list and
 * the cards read for it, so an edit of the copy never reaches the list. Not
 * responsible for reading the cards or keeping the deck (`open-sample-deck.ts`).
 *
 * @module onboarding/sample-deck-copy
 */
import { createGuestDeck } from "@/lib/deck/guest-deck";
import { makeDeckCard } from "@/lib/deck/store-factories";
import type { Deck, DeckCard } from "@/lib/deck/types";
import type {
  SealedLine,
  SealedList,
} from "@/lib/precon/foundations-commander/sealed-list";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** The words that label the copy a sample, in the player's language. */
export interface SampleDeckWords {
  readonly name: string;
  /** Names the official product, the source and its date. */
  readonly description: string;
  readonly tag: string;
}

/**
 * @param list - the sealed list
 * @param cards - the cards read for its printings, in any order
 * @param words - the copy's label
 * @returns the copy, under the guest deck's id, or `null` when a card of the
 *   list was not found: a sample is whole or it is not opened
 */
export function sampleDeckCopy(
  list: SealedList,
  cards: readonly ScryfallCard[],
  { name, description, tag }: SampleDeckWords
): Deck | null {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const commander = deckCardOf(list.commander, byId);
  const main = list.main.flatMap((line) => deckCardOf(line, byId) ?? []);
  if (commander === null || main.length < list.main.length) return null;
  return {
    ...createGuestDeck(),
    name,
    description,
    tags: [tag],
    commander: { ...commander, category: "commander" },
    cards: main,
    cardRowCount: main.length + 1,
  };
}

function deckCardOf(
  [scryfallId, quantity]: SealedLine,
  byId: ReadonlyMap<string, ScryfallCard>
): DeckCard | null {
  const card = byId.get(scryfallId);
  return card === undefined ? null : { ...makeDeckCard(card), quantity };
}
