"use client";
/**
 * How the in-deck filter's values read in the player's language, the same in
 * its lists and on its chips (I-37 slice 6).
 *
 * @module deck/useDeckFilterLabels
 */
import { useTranslations } from "next-intl";
import { CURVE_TOP_BUCKET, type CurveColour } from "@/lib/deck/curve-breakdown";
import type { CardTypeGroup } from "@/lib/deck/deck-type-counts";
import type { CardCategory } from "@/lib/deck/types";

/** The wording of a value, for each part of the filter. */
export interface DeckFilterLabels {
  readonly category: (value: CardCategory) => string;
  readonly type: (value: CardTypeGroup) => string;
  readonly manaValue: (value: number) => string;
  readonly colour: (value: CurveColour) => string;
}

/** The wording of the filter's values. */
export function useDeckFilterLabels(): DeckFilterLabels {
  const t = useTranslations("builder");
  return {
    category: (value) => t(`categories.${value}`),
    type: (value) => t(`deckFilter.types.${value}`),
    manaValue: (value) =>
      value === CURVE_TOP_BUCKET ? `${value}+` : `${value}`,
    colour: (value) => t(`manaColors.${value}`),
  };
}
