"use client";
/**
 * The symbols of a card in words, in the player's language, for a screen
 * reader: "2, Blue or 2 life" for `{2}{U/P}`.
 *
 * Card catalog (ui). The colours have the names the app gives them everywhere
 * (`builder.manaColors`), and `Intl.ListFormat` gives each language its own
 * "or". Which words a symbol gets is `symbol-words.ts`'s.
 *
 * @module hooks/useManaCostWords
 */
import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { parseManaCost } from "@/lib/mana/parse";
import { manaTokenInWords, type SymbolWords } from "@/lib/mana/symbol-words";

/** The names of the symbols in the player's language; the same object until it changes. */
export function useSymbolWords(): SymbolWords {
  const t = useTranslations("builder");
  const locale = useLocale();
  return useMemo(() => {
    const disjunction = new Intl.ListFormat(locale, { type: "disjunction" });
    return {
      colors: {
        W: t("manaColors.W"),
        U: t("manaColors.U"),
        B: t("manaColors.B"),
        R: t("manaColors.R"),
        G: t("manaColors.G"),
        C: t("manaColors.C"),
      },
      snow: t("manaWords.snow"),
      life: t("manaWords.life"),
      tap: t("manaWords.tap"),
      untap: t("manaWords.untap"),
      energy: t("manaWords.energy"),
      either: (choices) => disjunction.format(choices),
    };
  }, [t, locale]);
}

/**
 * Names the symbols of a cost.
 *
 * @returns a function taking a cost as Scryfall writes it, and returning its
 *   symbols in order, or an empty string for a card without a cost
 */
export function useManaCostWords(): (manaCost: string) => string {
  const words = useSymbolWords();
  return (manaCost) =>
    parseManaCost(manaCost)
      .map((token) => manaTokenInWords(token, words))
      .join(", ");
}
