"use client";
/**
 * The prices of one owned row as the collection page words them, in US dollars.
 *
 * Collection context, page UI.
 *
 * @module components/collection/useRowPrices
 */
import { useFormatter, useTranslations } from "next-intl";
import { collectionRowValue } from "@/lib/collection/collection-view";
import type { CollectionCard } from "@/lib/collection/types";

interface RowPrices {
  /** What the copies are worth together; a dash when the price is unknown, never $0.00 (I-06 AC-06-05). */
  readonly allCopies: string;
  /** "$1.50 each"; `null` when the price is unknown. */
  readonly oneCopy: string | null;
}

/** Words the prices of `card` in the player's language. */
export function useRowPrices(card: CollectionCard): RowPrices {
  const t = useTranslations("collection");
  const format = useFormatter();
  const inUsd = (amount: number) =>
    format.number(amount, { style: "currency", currency: "USD" });
  const value = collectionRowValue(card);
  return {
    allCopies: value === null ? "—" : inUsd(value),
    oneCopy:
      card.price === null ? null : t("priceEach", { price: inUsd(card.price) }),
  };
}
