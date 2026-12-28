"use client";
/**
 * The AI suggestions panel, each suggestion at the price of the printing the player would get
 * (`usePricedSuggestions`).
 *
 * Deck building (ui), loaded on demand by `AISuggestionsPanelSlot`.
 *
 * @module components/deck/PricedSuggestionsPanel
 */
import { usePricedSuggestions } from "@/hooks/usePricedSuggestions";
import {
  AISuggestionsPanel,
  type AISuggestionsPanelProps,
} from "./AISuggestionsPanel";

/** Takes the panel's own props: `result` is the answer as the server sent it. */
export function PricedSuggestionsPanel(panel: AISuggestionsPanelProps) {
  const { result, isLoading, budgetPerCard = null } = panel;
  const priced = usePricedSuggestions({
    result,
    isLoading,
    maxPerCard: budgetPerCard,
  });
  return <AISuggestionsPanel {...panel} result={priced} />;
}
