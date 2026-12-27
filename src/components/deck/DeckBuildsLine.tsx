/**
 * How many builds a listed deck has, and their estimated brackets from the lowest to the highest
 * (I-55 6.5).
 *
 * Deck building (ui), in a deck's card and in its row of My Decks. The words say "estimated": the
 * "B3" tag beside the deck's name is a bracket the owner chose.
 *
 * @module deck/DeckBuildsLine
 */
import { useTranslations } from "next-intl";
import type { Deck } from "@/lib/deck/types";

/** @returns nothing for a deck without a build besides its main one */
export function DeckBuildsLine({ deck }: { readonly deck: Deck }) {
  const t = useTranslations("deck.card");
  if (!deck.builds) return null;
  const { count, brackets } = deck.builds;
  const words = () => {
    if (!brackets) return t("builds", { count });
    const { lowest, highest } = brackets;
    return lowest === highest
      ? t("buildsOneBracket", { count, level: lowest })
      : t("buildsBrackets", { count, lowest, highest });
  };
  return (
    <p
      className="mt-0.5 text-xs text-[var(--text-secondary)]"
      title={brackets ? t("buildsHint") : undefined}
    >
      {words()}
    </p>
  );
}
