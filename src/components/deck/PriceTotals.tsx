/**
 * One currency's total for the deck you play, and the copies it leaves out
 * (I-96).
 *
 * Deck building (ui), shared by the stored total of the Deck Price panel and by
 * the totals read from Scryfall, so both say a missing amount in the same
 * places: the copies without an amount are counted under the total they are
 * missing from, and a currency without any amount says so rather than showing
 * a zero.
 *
 * @module deck/PriceTotals
 */
import { useLocale, useTranslations } from "next-intl";
import { formatEurPrice, formatUsdPrice } from "@/i18n/number-format";
import type { GroupPrice } from "@/lib/deck/price-breakdown";

const FORMATS = { USD: formatUsdPrice, EUR: formatEurPrice } as const;

interface CurrencyTotalProps {
  readonly currency: keyof typeof FORMATS;
  readonly total: GroupPrice;
  /** The messages that word a missing amount: one Scryfall did not send, or one the deck never saved. */
  readonly messages: "deck.scryfallTotals" | "deck.storedTotals";
  readonly amountClassName: string;
}

/** The amount with its currency code, then the copies without one, in words. */
export function CurrencyTotal({
  currency,
  total,
  messages,
  amountClassName,
}: CurrencyTotalProps) {
  const t = useTranslations(messages);
  const locale = useLocale();
  const amount = (value: number) => (
    <span className={amountClassName}>{FORMATS[currency](locale, value)}</span>
  );
  switch (total.kind) {
    case "priced":
      return amount(total.subtotal);
    case "partial":
      return (
        <>
          {amount(total.knownSubtotal)}
          <span className="block">
            {t("without", { count: total.unpricedCopies, currency })}
          </span>
        </>
      );
    case "unpriced":
      return t("none", { currency });
  }
  const exhaustiveTotal: never = total;
  return exhaustiveTotal;
}
