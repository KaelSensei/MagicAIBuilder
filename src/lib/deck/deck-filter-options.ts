/**
 * The values the in-deck filter offers for the open deck (I-37 requirement
 * 10.1). A value no card has would only empty the list, so it is left out.
 *
 * Deck building, pure. Apart from `deck-view-filter.ts` because the filter bar
 * alone reads it, in its own chunk.
 *
 * @module deck/deck-filter-options
 */
import {
  coloursOf,
  CURVE_COLOURS,
  curveBucketOf,
  isCurveRow,
  type CurveColour,
} from "./curve-breakdown";
import {
  CARD_TYPE_GROUPS,
  primaryCardType,
  type CardTypeGroup,
} from "./deck-type-counts";
import type { DeckViewFilter } from "./deck-view-filter";
import { CARD_CATEGORIES, type CardCategory, type DeckCard } from "./types";

/** The values each part of the filter offers, in the order to show them. */
export interface DeckFilterOptions {
  readonly category: readonly CardCategory[];
  readonly type: readonly CardTypeGroup[];
  readonly manaValue: readonly number[];
  readonly colour: readonly CurveColour[];
}

/** The values of `order` that the deck holds, or that the player picked. */
function present<T>(
  order: readonly T[],
  held: readonly T[],
  picked: T | null
): readonly T[] {
  const wanted = new Set<T | null>([...held, picked]);
  return order.filter((value) => wanted.has(value));
}

/**
 * The values the filter offers.
 *
 * @param cards - the main deck's rows
 * @param filter - the filter now: its picked values stay on offer even when
 *   their last card leaves the deck
 */
export function deckFilterOptions(
  cards: readonly DeckCard[],
  filter: DeckViewFilter
): DeckFilterOptions {
  const manaValues = new Set(
    cards.filter(isCurveRow).map(({ cmc }) => curveBucketOf(cmc))
  );
  if (filter.manaValue !== null) manaValues.add(filter.manaValue);
  return {
    category: present(
      CARD_CATEGORIES,
      cards.map((card) => card.category),
      filter.category
    ),
    type: present(CARD_TYPE_GROUPS, cards.map(primaryCardType), filter.type),
    manaValue: [...manaValues].toSorted((a, b) => a - b),
    colour: present(CURVE_COLOURS, cards.flatMap(coloursOf), filter.colour),
  };
}
