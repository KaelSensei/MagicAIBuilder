"use client";

/**
 * The open deck's bracket assessment, read the same way as the "to reach
 * bracket N" list: deck stats, then `explainBracket`, with the combos
 * `useCombos` found.
 *
 * Deck building, ui. Shared so the Rule 0 calculated column and that list
 * do not each invent a reading. A format without bracket scoring yields null.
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
 * unavailable once it failed.
 *
 * @param deck - the open deck
 * @returns the combo reading `explainBracket` accepts
 */
function useComboData(deck: Deck): ComboData {
  const { data, isLoading, isError } = useCombos(deck);
  return useMemo(
    () => comboDataOf({ data, isLoading, isError }),
    [data, isLoading, isError]
  );
}

/**
 * The deck's assessment, or null for a format without bracket scoring.
 *
 * @param deck - the open deck
 * @returns the assessment, or null
 */
export function useDeckBracketAssessment(deck: Deck): BracketAssessment | null {
  const comboData = useComboData(deck);
  return useMemo(
    () => explainBracket({ deck, stats: computeDeckStats(deck), comboData }),
    [deck, comboData]
  );
}
