/**
 * What an AI change set does to the deck's numbers: card count, average mana
 * value and price, before and after, with the limits of the evidence.
 *
 * AI copilot context. Pure and deterministic: no model computes any figure
 * here. A card without a price is counted apart, never as $0.00 (I-02,
 * AC-02-05), by the rule the deck list's subtotals follow (`groupPrice`).
 *
 * @module ai/suggestion-impact
 */
import { groupPrice, type GroupPrice } from "@/lib/deck/price-breakdown";

export interface CurrentCardImpactInput {
  readonly name: string;
  readonly quantity: number;
  readonly manaValue: number;
  readonly priceUsd: number | null;
}

export interface AdditionImpactInput {
  readonly name: string;
  readonly manaValue: number | null;
  readonly priceUsd: number | null;
  readonly colorCompatible: boolean | null;
  /** Whether the deck's format takes the card; null when unknown */
  readonly formatLegal: boolean | null;
  readonly verified: boolean;
}

/** The deck's numbers on one side of the change. */
interface ImpactSnapshot {
  readonly cards: number;
  /** Over the cards whose mana value is known, rounded to two decimals */
  readonly averageManaValue: number;
  /** In USD: the known total, and how many copies have no price */
  readonly price: GroupPrice;
}

export interface SuggestionImpact {
  readonly before: ImpactSnapshot;
  readonly after: ImpactSnapshot;
  readonly unverifiedAdditions: number;
  readonly incompatibleAdditions: readonly string[];
  readonly illegalAdditions: readonly string[];
}

/** A row of the deck on one side of the change; null where the card data is unknown. */
interface ImpactRow {
  readonly quantity: number;
  readonly manaValue: number | null;
  readonly priceUsd: number | null;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function snapshot(rows: readonly ImpactRow[]): ImpactSnapshot {
  let cards = 0;
  let knownManaCards = 0;
  let manaValue = 0;
  for (const row of rows) {
    cards += row.quantity;
    if (row.manaValue === null) continue;
    knownManaCards += row.quantity;
    manaValue += row.manaValue * row.quantity;
  }
  return {
    cards,
    averageManaValue:
      knownManaCards === 0 ? 0 : round(manaValue / knownManaCards),
    price: groupPrice(
      rows.map(({ priceUsd, quantity }) => ({ price: priceUsd, quantity }))
    ),
  };
}

/** The deck's rows once the cut names are gone; a name cuts one row, with all its copies. */
function withoutRemovals(
  currentCards: readonly CurrentCardImpactInput[],
  removalNames: readonly string[]
): readonly CurrentCardImpactInput[] {
  const rowsByName = new Map(currentCards.map((card) => [card.name, card]));
  const cutRows = new Set(removalNames.map((name) => rowsByName.get(name)));
  return currentCards.filter((card) => !cutRows.has(card));
}

/**
 * Projects deterministic deck metrics for a reviewed AI change set.
 *
 * @param currentCards - the deck's rows; a null `priceUsd` is an unknown price
 * @param additions - the picked suggestions, one copy each; null is unknown
 * @param removalNames - the picked cuts; a name the deck does not hold is ignored
 * @returns the numbers before and after, how many additions were not verified,
 *   and the names of those outside the deck's colours or not legal
 */
export function buildSuggestionImpact(
  currentCards: readonly CurrentCardImpactInput[],
  additions: readonly AdditionImpactInput[],
  removalNames: readonly string[]
): SuggestionImpact {
  const cardsAfter: readonly ImpactRow[] = [
    ...withoutRemovals(currentCards, removalNames),
    ...additions.map(({ manaValue, priceUsd }) => ({
      quantity: 1,
      manaValue,
      priceUsd,
    })),
  ];
  return {
    before: snapshot(currentCards),
    after: snapshot(cardsAfter),
    unverifiedAdditions: additions.filter((addition) => !addition.verified)
      .length,
    incompatibleAdditions: additions
      .filter((addition) => addition.colorCompatible === false)
      .map((addition) => addition.name),
    illegalAdditions: additions
      .filter((addition) => addition.formatLegal === false)
      .map((addition) => addition.name),
  };
}
