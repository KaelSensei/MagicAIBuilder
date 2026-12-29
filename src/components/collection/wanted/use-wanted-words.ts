"use client";
/**
 * A wanted card in words: which copies would do, how much it is wanted and what one costs.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/use-wanted-words
 */
import { useLocale, useTranslations } from "next-intl";
import { usePrintingLabels } from "@/components/card/use-printing-label";
import { formatLocalizedDate, formatUsdPrice } from "@/i18n/number-format";
import {
  priceOfFinish,
  type PrintingFacts,
} from "@/lib/collection/wanted/printing-facts";
import type { FormPrinting } from "@/lib/collection/wanted/wanted-form";
import type {
  Strictness,
  WantedFields,
  WantedFinish,
} from "@/lib/collection/wanted/wanted-item";

const setNameOf = (facts: PrintingFacts): string =>
  facts.state === "served" ? facts.setName : "";

/** The writings, in the page's language. */
export interface WantedWords {
  /** "Commander Masters, no. 396". */
  readonly printing: (printing: FormPrinting) => string;
  /** "Any printing from Commander Masters". */
  readonly strictness: (word: Strictness, printing: FormPrinting) => string;
  /** What would satisfy the player, and how much they want it, piece by piece. */
  readonly summary: (
    fields: WantedFields,
    printing: FormPrinting
  ) => readonly string[];
  /** The price of the finish wanted with its day, or that none is known; null without the facts. */
  readonly price: (facts: PrintingFacts, finish: WantedFinish) => string | null;
}

export function useWantedWords(): WantedWords {
  const t = useTranslations("collection.wanted");
  const locale = useLocale();
  const labels = usePrintingLabels();

  const printing = ({ setCode, collectorNumber, facts }: FormPrinting) =>
    labels.long({
      set: setCode.toUpperCase(),
      set_name: setNameOf(facts) || undefined,
      collector_number: collectorNumber,
    });
  const strictness = (word: Strictness, wanted: FormPrinting) =>
    t(`strictness.${word}`, {
      set: setNameOf(wanted.facts) || wanted.setCode.toUpperCase(),
      printing: printing(wanted),
    });

  return {
    printing,
    strictness,
    summary: (fields, wanted) => [
      t("copies", { count: fields.quantity }),
      strictness(fields.strictness, wanted),
      t(`finish.${fields.finish}`),
      t(`language.${fields.language}`),
      t(`minCondition.${fields.minCondition}`),
      t(`priority.${fields.priority}`),
      t(`gifts.${fields.forGifts ? "yes" : "no"}`),
      t(`trades.${fields.forTrade ? "yes" : "no"}`),
    ],
    price: (facts, finish) => {
      if (facts.state !== "served") return null;
      const price = priceOfFinish(facts.prices, finish);
      if (!price) {
        return t(finish === "any" ? "price.none" : "price.noneInFinish");
      }
      return t(`price.${price.finish}`, {
        price: formatUsdPrice(locale, price.usd),
        date: formatLocalizedDate(locale, new Date(facts.pricedAt)),
      });
    },
  };
}
