/**
 * A sealed list as the player's own working copy (I-17 requirement 2.1, I-39
 * requirement 4.3).
 *
 * Pure. It builds a new deck from the sealed list and the cards read for it, so
 * an edit of the copy never reaches the list. Not responsible for reading the
 * cards or keeping the deck (`open-working-copy.ts`).
 *
 * @module precon/working-copy
 */
import { createGuestDeck } from "@/lib/deck/guest-deck";
import { makeDeckCard } from "@/lib/deck/store-factories";
import type { Deck, DeckCard } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { PreconCardLine } from "./catalogue";

/** What the copy says of itself, in the player's language. */
export interface WorkingCopyWords {
  readonly name: string;
  /** Names the official product, the source and its date. */
  readonly description: string;
  readonly tags: readonly string[];
}

/**
 * @param list - the sealed list, led by one commander
 * @param cards - the cards read for its printings, in any order
 * @param words - the copy's name, description and tags
 * @returns the copy, under the guest deck's id, or `null` when a card of the
 *   list was not found or the list has not exactly one commander: a copy is
 *   whole or it is not opened
 */
export function workingCopyOf(
  list: readonly PreconCardLine[],
  cards: readonly ScryfallCard[],
  { name, description, tags }: WorkingCopyWords
): Deck | null {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const commanders: DeckCard[] = [];
  const main: DeckCard[] = [];
  for (const line of list) {
    const card = byId.get(line.scryfallId);
    if (card === undefined) return null;
    (line.zone === "commander" ? commanders : main).push({
      ...makeDeckCard(card),
      quantity: line.quantity,
      printingSource: "source",
    });
  }
  const [commander, ...others] = commanders;
  if (commander === undefined || others.length > 0) return null;
  return {
    ...createGuestDeck(),
    name,
    description,
    tags: [...tags],
    commander: { ...commander, category: "commander" },
    cards: main,
    cardRowCount: main.length + 1,
  };
}
