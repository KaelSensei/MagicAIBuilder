/**
 * Scryfall's two amounts for one printing, written for the player's locale.
 *
 * Card catalog, presentation side. I-96: each amount is Scryfall's own figure
 * with its currency code, neither is converted into the other, and an amount
 * Scryfall did not send is `null` for the caller to name as missing, never a
 * zero. One place decides which currencies show and in what order, for the
 * printing selector and quick add alike.
 *
 * @module components/card/scryfall-amounts
 */
import { formatEurPrice, formatUsdPrice } from "@/i18n/number-format";
import { priceEurOf, priceUsdOf, type PricedCard } from "@/lib/scryfall/price";

/** The currencies Scryfall sends a non-foil amount in, in display order. */
const CURRENCIES = [
  { currency: "USD", read: priceUsdOf, format: formatUsdPrice },
  { currency: "EUR", read: priceEurOf, format: formatEurPrice },
] as const;

/** One currency's amount for a printing. */
export interface ScryfallAmount {
  readonly currency: "USD" | "EUR";
  /** The amount with its currency code, or null when Scryfall sent none. */
  readonly text: string | null;
}

/**
 * The dollar amount, then the euro amount.
 *
 * @param card - the printing, as Scryfall sent it
 * @param locale - the page's locale
 */
export function scryfallAmounts(
  card: PricedCard,
  locale: string
): readonly ScryfallAmount[] {
  return CURRENCIES.map(({ currency, read, format }) => {
    const amount = read(card);
    return { currency, text: amount === null ? null : format(locale, amount) };
  });
}
