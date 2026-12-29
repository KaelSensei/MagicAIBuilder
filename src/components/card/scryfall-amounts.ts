/**
 * Scryfall's two amounts for one printing, written for the player's locale.
 *
 * Card catalog, presentation side. I-96: each amount is Scryfall's own figure
 * with its currency code, neither is converted into the other, and an amount
 * Scryfall did not send is `null` for the caller to name as missing, never a
 * zero. One place decides which currencies show and in what order, for the
 * printing selector, quick add and the prices saved with a deck row alike.
 *
 * @module components/card/scryfall-amounts
 */
import { formatEurPrice, formatUsdPrice } from "@/i18n/number-format";
import type { DeckCard } from "@/lib/deck/types";
import { priceEurOf, priceUsdOf, type PricedCard } from "@/lib/scryfall/price";

/** The prices a deck row saved with its printing. */
export type StoredPriceRow = Pick<DeckCard, "price" | "priceEur">;

/** The currencies Scryfall sends a non-foil amount in, in display order. */
const CURRENCIES = [
  {
    currency: "USD",
    read: priceUsdOf,
    stored: ({ price }: StoredPriceRow) => price,
    format: formatUsdPrice,
  },
  {
    currency: "EUR",
    read: priceEurOf,
    stored: ({ priceEur }: StoredPriceRow) => priceEur ?? null,
    format: formatEurPrice,
  },
] as const;

/** One currency's amount for a printing. */
export interface ScryfallAmount {
  readonly currency: "USD" | "EUR";
  /** The amount with its currency code, or null when there is none. */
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

/**
 * The dollar amount, then the euro amount, that a deck row saved. A row saved
 * before slice 4 of I-96 has no euros.
 *
 * @param row - the deck row
 * @param locale - the page's locale
 */
export function storedAmounts(
  row: StoredPriceRow,
  locale: string
): readonly ScryfallAmount[] {
  return CURRENCIES.map(({ currency, stored, format }) => {
    const amount = stored(row);
    return { currency, text: amount === null ? null : format(locale, amount) };
  });
}
