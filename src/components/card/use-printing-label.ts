"use client";
/**
 * A printing in words: its set and its collector number, which tells two printings of one set
 * apart (I-57 requirement 7.3).
 *
 * Card catalog (ui).
 *
 * @module components/card/use-printing-label
 */
import { useTranslations } from "next-intl";
import type { ScryfallCard } from "@/lib/scryfall/types";

type PrintingPlace = Pick<
  ScryfallCard,
  "set" | "set_name" | "collector_number"
>;

/**
 * The two ways to write a printing. Without its number it is written by its set alone, and a deck
 * row, which keeps neither, gives an empty text.
 */
export interface PrintingLabels {
  /** "Magic 2010, no. 146". */
  readonly long: (printing: PrintingPlace) => string;
  /** "M10 no. 146". */
  readonly short: (printing: PrintingPlace) => string;
}

/** @returns the two writings, in the page's language */
export function usePrintingLabels(): PrintingLabels {
  const t = useTranslations("card.printing");
  return {
    long: ({ set = "", set_name: name = set, collector_number: number }) =>
      number ? t("named", { set: name, number }) : name,
    short: ({ set = "", collector_number: number }) => {
      const code = set.toUpperCase();
      return number ? t("code", { code, number }) : code;
    },
  };
}
