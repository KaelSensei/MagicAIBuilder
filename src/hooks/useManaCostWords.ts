"use client";
/**
 * A mana cost in words, for a screen reader: "2, Blue or 2 life" for `{2}{U/P}`.
 *
 * Card catalog (ui). The colours have the names the app gives them everywhere
 * (`builder.manaColors`), and `Intl.ListFormat` gives each language its own "or".
 *
 * @module hooks/useManaCostWords
 */
import { useLocale, useTranslations } from "next-intl";
import { parseManaCost, type ManaToken } from "@/lib/mana/parse";

/**
 * Names the symbols of a cost.
 *
 * @returns a function taking a cost as Scryfall writes it, and returning its
 *   symbols in order, or an empty string for a card without a cost
 */
export function useManaCostWords(): (manaCost: string) => string {
  const t = useTranslations("builder");
  const locale = useLocale();
  const either = new Intl.ListFormat(locale, { type: "disjunction" });

  const symbolName = (symbol: string): string => {
    switch (symbol) {
      case "W":
      case "U":
      case "B":
      case "R":
      case "G":
      case "C":
        return t(`manaColors.${symbol}`);
      case "S":
        return t("manaWords.snow");
      // CR 107.4f: a Phyrexian symbol is paid with its colour or 2 life.
      case "P":
        return t("manaWords.life");
      default:
        return symbol;
    }
  };
  const words = (token: ManaToken): string => {
    switch (token.kind) {
      case "generic":
        return token.value;
      case "color":
        return symbolName(token.color);
      case "hybrid":
        return either.format([token.left, token.right].map(symbolName));
      case "unknown":
        return token.raw;
      default: {
        const exhaustive: never = token;
        return exhaustive;
      }
    }
  };
  return (manaCost) => parseManaCost(manaCost).map(words).join(", ");
}
