/**
 * The colour filter of the deck comparison (I-08, US-08-14-01): which rows stay
 * on screen for the chosen colours. It reads the comparison and changes neither
 * deck.
 *
 * @module deck/comparison-color-filter
 */
import type { COLOR_SYMBOLS } from "@/lib/mana/colors";
import type { DeckCardComparison } from "./comparison";

/**
 * A choice of the filter: one of the five colours (CR 105.1), or `C` for the
 * cards without one (CR 105.2).
 */
export type ComparisonColor = (typeof COLOR_SYMBOLS)[number];

/** Whether a card belongs to one choice of the filter, by its colour identity. */
function belongsTo(
  color: ComparisonColor,
  colorIdentity: readonly string[]
): boolean {
  return color === "C"
    ? colorIdentity.length === 0
    : colorIdentity.includes(color);
}

/**
 * Keeps, in every section, the cards whose colour identity (CR 903.4)
 * holds any of the chosen colours. The identity, not the colour, so a land goes
 * with the mana it makes.
 *
 * @param cards The whole comparison.
 * @param chosen The chosen colours; none means no filter.
 * @returns The comparison as the view shows it.
 */
export function filterComparisonByColors(
  cards: DeckCardComparison,
  chosen: readonly ComparisonColor[]
): DeckCardComparison {
  if (chosen.length === 0) return cards;
  const isShown = (card: { readonly colorIdentity: readonly string[] }) =>
    chosen.some((color) => belongsTo(color, card.colorIdentity));

  return {
    shared: cards.shared.filter(isShown),
    onlyLeft: cards.onlyLeft.filter(isShown),
    onlyRight: cards.onlyRight.filter(isShown),
    quantityChanges: cards.quantityChanges.filter(isShown),
    moved: cards.moved.filter(isShown),
  };
}

/** The cards a comparison lists. A quantity change or a move is also a shared card, so it counts once. */
function listedCards(cards: DeckCardComparison): number {
  return cards.shared.length + cards.onlyLeft.length + cards.onlyRight.length;
}

/**
 * How many cards the filter hides: card names, not copies, as the sections
 * list them.
 *
 * @param cards The whole comparison.
 * @param shown What {@link filterComparisonByColors} kept of it.
 */
export function hiddenCardCount(
  cards: DeckCardComparison,
  shown: DeckCardComparison
): number {
  return listedCards(cards) - listedCards(shown);
}
