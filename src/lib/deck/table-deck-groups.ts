/**
 * The card groups of a deck's table view, and the search box that narrows them
 * (I-50 requirement 6.1).
 *
 * Deck-building context, pure, and apart from `table-deck.ts` because it runs
 * in the browser: the page loads none of the rules that build the view.
 *
 * @module deck/table-deck-groups
 */
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { spellOutLigatures, stripDiacritics } from "@/lib/text/transliterate";
import type { CardCategory } from "./types";

/** A card of the table view. */
export interface TableCard {
  readonly id: string;
  readonly name: string;
  readonly quantity: number;
  /** The stored Scryfall image, empty when the row was saved without one. */
  readonly imageUri: string;
}

/** One category of the main deck, with at least one card. */
export interface TableGroup {
  readonly id: CardCategory;
  /** The copies the group holds, not its lines. */
  readonly count: number;
  /** In alphabetical order, as a player looks a name up. */
  readonly cards: readonly TableCard[];
}

/**
 * Groups cards under a category and counts their copies.
 *
 * @param id - the category
 * @param cards - its cards, in the order to show them
 * @returns the group alone in a list, or an empty list when it has no card
 */
export function tableGroup(
  id: CardCategory,
  cards: readonly TableCard[]
): readonly TableGroup[] {
  if (cards.length === 0) return [];
  const count = cards.reduce((sum, card) => sum + card.quantity, 0);
  return [{ id, count, cards }];
}

/**
 * `text` as the search compares it: lower case, no accent, ligatures spelled
 * out and straight apostrophes, because a phone's keyboard types "’" and
 * nobody types "Lim-Dûl" during a game.
 */
function searchKey(text: string): string {
  return stripDiacritics(spellOutLigatures(normalizeImportedName(text)));
}

/**
 * Keeps the cards whose name holds every word of the query, in any order.
 *
 * @param groups - the main deck's groups
 * @param query - what the reader typed; blank keeps everything
 * @returns the groups that still have a card, their copies counted again
 */
export function searchTableGroups(
  groups: readonly TableGroup[],
  query: string
): readonly TableGroup[] {
  const words = searchKey(query).split(" ");
  return groups.flatMap(({ id, cards }) => {
    const found = cards.filter(({ name }) => {
      const key = searchKey(name);
      return words.every((word) => key.includes(word));
    });
    return tableGroup(id, found);
  });
}

/**
 * The cards of the table view one after the other, as the page shows them from
 * top to bottom (I-93: the command zone is in the sequence).
 *
 * @param commandZone - the commander, its partner and the companion
 * @param groups - the main deck's groups on screen, already searched
 * @returns every card once, whatever its number of copies
 */
export function cardsInReadingOrder(
  commandZone: readonly { readonly card: TableCard }[],
  groups: readonly TableGroup[]
): readonly TableCard[] {
  return [
    ...commandZone.map(({ card }) => card),
    ...groups.flatMap(({ cards }) => cards),
  ];
}

/** Where a card stands in the reading order. */
export interface ReadingPlace {
  /** From 1. */
  readonly current: number;
  readonly total: number;
  /** The card before it, absent on the first one. */
  readonly previous: TableCard | undefined;
  /** The card after it, absent on the last one. */
  readonly next: TableCard | undefined;
}

/**
 * Finds a card's place among the cards being read.
 *
 * @param cards - the cards in reading order
 * @param id - the card on screen; it must be one of `cards`
 */
export function placeInReadingOrder(
  cards: readonly TableCard[],
  id: string
): ReadingPlace {
  const index = cards.findIndex((card) => card.id === id);
  return {
    current: index + 1,
    total: cards.length,
    // Past either end the list holds no card, so each is undefined there.
    previous: cards[index - 1],
    next: cards[index + 1],
  };
}
