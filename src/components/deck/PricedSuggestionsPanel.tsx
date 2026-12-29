"use client";
/**
 * The AI suggestions panel, each suggestion at the price of the printing the player would get
 * (`usePricedSuggestions`), and judged against the deck on screen, which may have changed since the
 * answer (I-02 slice 4).
 *
 * Deck building (ui), loaded on demand by `AISuggestionsPanelSlot`.
 *
 * @module components/deck/PricedSuggestionsPanel
 */
import { usePricedSuggestions } from "@/hooks/usePricedSuggestions";
import { useDeckStore } from "@/lib/deck/store";
import { openDeckOf } from "@/lib/deck/open-deck";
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
  const deck = useDeckStore(openDeckOf);
  return <AISuggestionsPanel {...panel} deck={deck} result={priced} />;
}
