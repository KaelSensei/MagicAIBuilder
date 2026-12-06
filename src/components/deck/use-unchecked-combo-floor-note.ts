"use client";
/**
 * The sentence for a two-card-combo floor the estimate could not check: the
 * combo lookup has not answered, it failed, or it never ran on a list too
 * short to be looked up (I-77 4.3).
 *
 * Deck building (ui). The bracket badge's note, its audit's combo row and the
 * Rule 0 sheet's calculated column read it, through the "To reach Bracket N"
 * list's own map (`UNCHECKED_COMBO_FLOOR_NOTE`), so every surface words one
 * state the same way. The lookup's minimum comes from the combos context, so
 * no catalogue repeats the number.
 *
 * @module deck/use-unchecked-combo-floor-note
 */
import { useTranslations } from "next-intl";
import type { NotCheckedReason } from "@/lib/deck/explain-bracket";
import { UNCHECKED_COMBO_FLOOR_NOTE } from "@/lib/deck/path-to-bracket";
import { COMBO_LOOKUP_MINIMUM_NAMES } from "@/modules/combos";

/**
 * The values every unchecked-combo sentence may name: the names a list needs
 * before the builder looks it up.
 */
export const UNCHECKED_COMBO_FLOOR_VALUES = {
  minimum: COMBO_LOOKUP_MINIMUM_NAMES,
} as const;

/**
 * Words why the two-card-combo floor was not checked.
 *
 * @returns a function giving the sentence for a reason, in the current locale
 */
export function useUncheckedComboFloorNote(): (
  reason: NotCheckedReason
) => string {
  const t = useTranslations("builder.details.bracketPath");
  return (reason) =>
    t(UNCHECKED_COMBO_FLOOR_NOTE[reason], UNCHECKED_COMBO_FLOOR_VALUES);
}
