/**
 * What a deck is worth in dollars and in euros by the amounts Scryfall sends
 * for its printings (I-96).
 *
 * Deck building, pure. Both totals come from one read of the printings: the two
 * figures are of the same moment, and neither is converted from the other or
 * completed with a price a row stored earlier. Not responsible for: reading the printings, or the stored
 * total (`useDeckPrice`).
 *
 * @module deck/scryfall-totals
 */
import { groupPrice, type CurrencyTotals } from "@/lib/deck/price-breakdown";
import type { DeckCard } from "@/lib/deck/types";
import { priceEurOf, priceUsdOf, type PricedCard } from "@/lib/scryfall/price";

/** A printing as Scryfall sent it: its id and its prices. */
export interface PricedPrinting extends PricedCard {
  readonly id: string;
}

/**
 * Adds up Scryfall's non-foil amounts for the given rows, currency by currency.
 *
 * @param rows - the rows to price; one without a printing, or whose printing is
 *   not in `printings`, counts as without an amount in both currencies
 * @param printings - the printings Scryfall returned, in any order
 */
export function scryfallTotals(
  rows: readonly Pick<DeckCard, "scryfallId" | "quantity">[],
  printings: readonly PricedPrinting[]
): CurrencyTotals {
  // Scryfall writes ids in lower case; a stored id may hold capitals.
  const byId = new Map(printings.map((card) => [card.id.toLowerCase(), card]));
  const totalOf = (priceOf: (card: PricedCard) => number | null) =>
    groupPrice(
      rows.map(({ scryfallId, quantity }) => {
        const printing = byId.get(scryfallId?.toLowerCase() ?? "");
        return { quantity, price: printing ? priceOf(printing) : null };
      })
    );
  return { usd: totalOf(priceUsdOf), eur: totalOf(priceEurOf) };
}
