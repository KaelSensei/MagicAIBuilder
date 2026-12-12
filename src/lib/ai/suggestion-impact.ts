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
  readonly commanderLegal: boolean | null;
  readonly verified: boolean;
}

interface ImpactSnapshot {
  readonly cards: number;
  readonly averageManaValue: number;
  readonly knownPriceUsd: number;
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
  let knownPriceUsd = 0;
  for (const row of rows) {
    cards += row.quantity;
    knownPriceUsd += (row.priceUsd ?? 0) * row.quantity;
    if (row.manaValue === null) continue;
    knownManaCards += row.quantity;
    manaValue += row.manaValue * row.quantity;
  }
  return {
    cards,
    averageManaValue:
      knownManaCards === 0 ? 0 : round(manaValue / knownManaCards),
    knownPriceUsd: round(knownPriceUsd),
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

/** Projects deterministic deck metrics for a reviewed AI change set. */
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
      .filter((addition) => addition.commanderLegal === false)
      .map((addition) => addition.name),
  };
}
