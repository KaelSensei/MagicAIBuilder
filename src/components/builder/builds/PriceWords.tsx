"use client";
/**
 * The price of a list in words, and what sets two prices apart (I-55 6.4).
 *
 * Deck building (ui). A card without a price is counted under the amount it is missing from, never
 * as a zero.
 *
 * @module builder/builds/PriceWords
 */
import { useLocale, useTranslations } from "next-intl";
import { formatUsdPrice } from "@/i18n/number-format";
import { knownAmount, priceChange } from "@/lib/deck/builds/build-figures";
import type { GroupPrice } from "@/lib/deck/price-breakdown";

/** The amount, and the cards it leaves out. */
export function PriceWords({ price }: { readonly price: GroupPrice }) {
  const t = useTranslations("deck.scryfallTotals");
  const locale = useLocale();
  const amount = knownAmount(price);
  if (amount === null) return t("none", { currency: "USD" });
  return (
    <>
      <span className="font-medium tabular-nums">
        {formatUsdPrice(locale, amount)}
      </span>
      {price.kind === "partial" && (
        <span className="block text-xs">
          {t("without", { count: price.unpricedCopies, currency: "USD" })}
        </span>
      )}
    </>
  );
}

/** How the second price differs from the first, and why that may be inexact. */
export function PriceChangeWords({
  before,
  after,
  wording,
}: {
  readonly before: GroupPrice;
  readonly after: GroupPrice;
  /** "main": the first price is the main build's; "lists": two lists compared. */
  readonly wording: "main" | "lists";
}) {
  const tMain = useTranslations("builder.builds.figures");
  const tLists = useTranslations("builder.builds.figures.compared");
  const locale = useLocale();
  const t = wording === "main" ? tMain : tLists;
  const change = priceChange(before, after);
  if (change === null) return t("unknown");
  const amount = formatUsdPrice(locale, Math.abs(change));
  const direction = change > 0 ? "more" : "less";
  const isPartial = before.kind === "partial" || after.kind === "partial";
  return (
    <>
      {change === 0 ? t("same") : t(direction, { amount })}
      {isPartial && <span className="block">{tMain("incomplete")}</span>}
    </>
  );
}
