"use client";
/**
 * Prints the swap kit, a sheet or a switch list, alone and in black on white (I-55 7.4).
 *
 * Deck building (ui), loaded with `SwapKitDialog`.
 *
 * @module builder/builds/use-print-swap-paper
 */
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { swapPaperHtml, type PaperSheet } from "@/lib/deck/builds/swap-paper";
import { printHtmlDocument } from "@/lib/print-html-document";
import type { SwapList } from "./use-swap-lists";

/** @returns what prints the sheets, dated today */
export function usePrintSwapPaper(
  deckName: string
): (sheets: readonly PaperSheet[]) => void {
  const lang = useLocale();
  const format = useFormatter();
  return (sheets) => {
    const date = format.dateTime(new Date(), { dateStyle: "long" });
    printHtmlDocument(swapPaperHtml({ lang, deckName, date, sheets }));
  };
}

/** @returns a sentence for each of these lists that keeps changes aside */
export function useHeldNotes(): (
  lists: readonly SwapList[]
) => readonly string[] {
  const t = useTranslations("builder.builds.swap");
  return (lists) =>
    lists.flatMap(({ name, held }) =>
      held.length > 0 ? [t("held", { name, count: held.length })] : []
    );
}
