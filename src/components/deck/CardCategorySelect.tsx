"use client";
/**
 * The choice of a main deck card's category, named after the card: the same
 * one in the list, the grid and the stacks.
 *
 * Deck building (ui).
 *
 * @module deck/CardCategorySelect
 */
import { useTranslations } from "next-intl";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import { EDITABLE_CATEGORIES } from "@/lib/deck/editable-categories";
import type { CardCategory, DeckCard } from "@/lib/deck/types";

interface CardCategorySelectProps {
  readonly card: Pick<DeckCard, "id" | "name" | "category">;
  readonly onChangeCategory: (id: string, category: CardCategory) => void;
  /** The look of the field in its row or tile. */
  readonly className: string;
}

/** A field with every category a player can give a card, on the card's own. */
export function CardCategorySelect({
  card,
  onChangeCategory,
  className,
}: CardCategorySelectProps) {
  const t = useTranslations("builder");
  const name = useLocalizedDeckName(card.name);
  return (
    <select
      aria-label={t("actions.changeCategoryFor", { name })}
      value={card.category}
      onChange={(event) => {
        const category = EDITABLE_CATEGORIES.find(
          (candidate) => candidate === event.currentTarget.value
        );
        if (category) onChangeCategory(card.id, category);
      }}
      className={className}
    >
      {EDITABLE_CATEGORIES.map((category) => (
        <option key={category} value={category}>
          {t(`categories.${category}`)}
        </option>
      ))}
    </select>
  );
}
