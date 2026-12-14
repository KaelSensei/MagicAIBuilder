"use client";

/**
 * The words of a price that may be partly or wholly unknown, for a figure
 * shown beside another one: both decks of a comparison, or one deck before and
 * after a change.
 *
 * The deck list's group headings word the same rule in `GroupPriceSubtotal`,
 * with a spoken sentence of their own and the currency written as a code.
 *
 * @module deck/use-group-price-text
 */
import { useFormatter, useTranslations } from "next-intl";
import type { GroupPrice } from "@/lib/deck/price-breakdown";

/**
 * Words a price as the deck list words a group's subtotal.
 *
 * @returns a function that gives the amount when every price is known, the
 *   known amount and the number of copies without a price when some are
 *   missing, and "no price" when none is known; never $0.00 for an unknown
 */
export function useGroupPriceText(): (price: GroupPrice) => string {
  const t = useTranslations("deck.stats");
  const format = useFormatter();
  const inUsd = (amount: number) =>
    format.number(amount, { style: "currency", currency: "USD" });

  return (price) => {
    switch (price.kind) {
      case "priced":
        return inUsd(price.subtotal);
      case "partial":
        return t("groupSubtotalWithUnpriced", {
          amount: inUsd(price.knownSubtotal),
          count: price.unpricedCopies,
        });
      case "unpriced":
        return t("groupNoPrice");
    }
    const exhaustivePrice: never = price;
    return exhaustivePrice;
  };
}
