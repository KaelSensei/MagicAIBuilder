/**
 * The price the printing selector shows for a printing (I-57 slice 12).
 *
 * Card catalog, pure. The ordinary finish goes first: its price is the one a deck row keeps and
 * the rule compares (`priceUsdOf`). A printing sold only in foil has no such price, so the price it
 * does have is given with its finish, never as the ordinary one. Dollars only: the euro price is a
 * price of its own (I-96) and never stands in for a missing one.
 *
 * @module printing/listed-price
 */
import { toUsdPrice } from "@/lib/scryfall/price";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** Scryfall's price fields, the ordinary finish first (https://scryfall.com/docs/api/cards, "prices", read 2026-12-27). */
const PRICE_FIELDS = [
  ["nonfoil", "usd"],
  ["foil", "usd_foil"],
  ["etched", "usd_etched"],
] as const;

/** A price in US dollars, and the finish it is for. */
export interface ListedPrice {
  readonly finish: (typeof PRICE_FIELDS)[number][0];
  readonly usd: number;
}

/** @returns the first finish that has a price; null when Scryfall has none in dollars, never a zero */
export function listedPriceOf({
  prices,
}: Pick<ScryfallCard, "prices">): ListedPrice | null {
  for (const [finish, field] of PRICE_FIELDS) {
    const usd = toUsdPrice(prices?.[field]);
    if (usd !== null) return { finish, usd };
  }
  return null;
}
