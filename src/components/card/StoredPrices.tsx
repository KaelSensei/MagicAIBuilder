"use client";
/**
 * The two Scryfall prices saved with a card of a deck, on its row (I-96).
 *
 * Card catalog, presentation side. The dollars stand over the euros, each with
 * its currency code, and an amount the deck does not hold says so in words: the
 * card may be older than the saved euros, so nothing here claims that Scryfall
 * has none. The two lines are as tall as the row's own buttons (24 px), so a row
 * keeps its height. Not responsible for: the prices of a printing just read from
 * Scryfall (`ScryfallPrices`).
 *
 * @module components/card/StoredPrices
 */
import { useLocale, useTranslations } from "next-intl";
import { storedAmounts, type StoredPriceRow } from "./scryfall-amounts";

interface StoredPricesProps {
  readonly card: StoredPriceRow;
  readonly className?: string;
}

/**
 * One line per currency, after "Saved Scryfall prices" for a screen reader.
 *
 * @param card - the deck row whose prices are shown
 * @param className - colours and spacing from the host row
 */
export function StoredPrices({ card, className = "" }: StoredPricesProps) {
  const t = useTranslations("card.storedPrices");
  const locale = useLocale();
  return (
    <span
      className={`relative inline-flex shrink-0 flex-col items-end text-[0.6875rem] leading-none tabular-nums ${className}`}
    >
      <span className="sr-only">{t("label")}</span>
      {storedAmounts(card, locale).map(({ currency, text }) => (
        <span key={currency} className="whitespace-nowrap">
          {text ?? t("none", { currency })}
        </span>
      ))}
    </span>
  );
}
