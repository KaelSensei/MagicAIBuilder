/**
 * Whether cards cost more than the most a player pays for one card (I-57 slice 7, requirement 3.4).
 *
 * AI copilot, pure. The language model is told the limit, and what it knows of prices is old, so
 * the site checks the printing each card really gets. The check reports and takes no card out: the
 * player may own it, or prefer it.
 *
 * Not responsible for: choosing a printing (`lib/printing`), or the price of a whole deck.
 *
 * @module ai/card-budget
 */

/** `unknown`: the printing has no price in US dollars. It is never read as free (I-02, AC-02-05). */
export type BudgetStanding = "within" | "over" | "unknown";

/**
 * @param priceUsd - the price of the printing the card gets, or null when it has none
 * @param maxPerCard - the most one card may cost, itself included, in US dollars
 */
export function budgetStandingOf(
  priceUsd: number | null,
  maxPerCard: number
): BudgetStanding {
  if (priceUsd === null) return "unknown";
  return priceUsd > maxPerCard ? "over" : "within";
}

/** A card's name and the price of its printing, as a deck row holds them. */
interface PricedRow {
  readonly name: string;
  readonly price: number | null;
}

/** The cards of a list a player should look at before they buy it. */
export interface CardBudgetCheck {
  readonly maxPerCard: number;
  /** The cards over the limit, the most expensive first. */
  readonly over: readonly { readonly name: string; readonly price: number }[];
  /** The names of the cards without a price, in the list's order. */
  readonly unpriced: readonly string[];
}

/**
 * @param rows - the cards of a list, one row per card
 * @param maxPerCard - the most one card may cost, or null when the player set no limit
 * @returns null when there is no limit, or nothing to say of it
 */
export function checkCardBudget(
  rows: readonly PricedRow[],
  maxPerCard: number | null
): CardBudgetCheck | null {
  if (maxPerCard === null) return null;
  const over = rows.flatMap(({ name, price }) =>
    price !== null && budgetStandingOf(price, maxPerCard) === "over"
      ? [{ name, price }]
      : []
  );
  const unpriced = rows.flatMap(({ name, price }) =>
    price === null ? [name] : []
  );
  if (over.length + unpriced.length === 0) return null;
  return {
    maxPerCard,
    over: over.sort((a, b) => b.price - a.price),
    unpriced,
  };
}
