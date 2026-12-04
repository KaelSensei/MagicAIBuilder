"use client";

/**
 * The open deck's bracket assessment, computed as the builder's badge does:
 * `computeDeckStats`, then `explainBracket`, with the combos `useCombos`
 * found, mapped by the same `comboDataOf`.
 *
 * Deck building, ui. `DeckDetailsPanel` calls it once and hands the result to
 * the "To reach Bracket N" list and to the Rule 0 sheet's calculated column,
 * so both read one estimate. The builder page calls it for the bracket badge,
 * its audit and the summary bar. A format without bracket scoring, or no deck
 * yet, yields null. The combos found carry the date the lookup answered, which
 * the audit names (I-77 3.1).
 *
 * @module deck/use-deck-bracket-assessment
 */
import { useMemo } from "react";
import type { BracketAssessment } from "@/lib/deck/bracket-assessment";
import { comboDataOf } from "@/lib/deck/combo-data-of";
import { explainBracket, type ComboData } from "@/lib/deck/explain-bracket";
import { computeDeckStats } from "@/lib/deck/stats";
import type { Deck } from "@/lib/deck/types";
import { useCombos } from "@/modules/combos/client";

/**
 * The deck's combo data: pending while the lookup has not answered,
 * unavailable once it failed, not looked up while the list is too short for
 * it, dated by its answer otherwise.
 *
 * @param deck - the open deck, or null while none is open
 * @returns the combo reading `explainBracket` accepts
 */
function useComboData(deck: Deck | null): ComboData {
  const { data, isLoading, isError, isEnabled, dataUpdatedAt } =
    useCombos(deck);
  return useMemo(
    () =>
      comboDataOf({
        data,
        isLoading,
        isError,
        isEnabled,
        updatedAt: dataUpdatedAt,
      }),
    [data, isLoading, isError, isEnabled, dataUpdatedAt]
  );
}

/**
 * The deck's assessment, or null for a format without bracket scoring.
 *
 * @param deck - the open deck, or null while none is open
 * @returns the assessment, or null
 */
export function useDeckBracketAssessment(
  deck: Deck | null
): BracketAssessment | null {
  const comboData = useComboData(deck);
  return useMemo(
    () =>
      deck === null
        ? null
        : explainBracket({ deck, stats: computeDeckStats(deck), comboData }),
    [deck, comboData]
  );
}
