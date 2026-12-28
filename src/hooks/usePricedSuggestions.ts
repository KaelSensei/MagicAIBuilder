"use client";
/**
 * The AI's answer with each suggestion at the price of the printing that adding it gives, checked
 * against the player's limit per card (I-57 slice 7).
 *
 * AI copilot (client). Until the printings are known, and while the answer is still arriving, the
 * suggestions keep the price the server sent, and nothing is said of the limit.
 *
 * @module hooks/usePricedSuggestions
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { cardsSuggested, priceSuggestions } from "@/lib/ai/suggestion-pricing";
import { printingsOfSuggestions } from "@/lib/ai/suggestion-printings";
import type { AISuggestionResult } from "@/lib/ai/suggestion-types";
import { useCollectionStore } from "@/lib/collection/store";
import { chooseOwnedPrinting } from "@/lib/deck/owned-printing-choice";
import { useDeckStore } from "@/lib/deck/store";
import { SUGGESTED_PRINTINGS_KEY } from "./suggested-printings-key";

/** The answer on screen, and the limit the player has chosen. */
interface AnswerToPrice {
  readonly result: AISuggestionResult | null;
  /** True while suggestions are still arriving: the cards are then asked about once, at the end. */
  readonly isLoading: boolean;
  /** The most one card may cost, in US dollars; null for no limit. */
  readonly maxPerCard: number | null;
}

/** @returns the answer to show; `result` itself while its printings are not known */
export function usePricedSuggestions({
  result,
  isLoading,
  maxPerCard,
}: AnswerToPrice): AISuggestionResult | null {
  const deckId = useDeckStore(({ activeDeckId }) => activeDeckId);
  const nonFoil = useCollectionStore(({ collectionCards }) => collectionCards);
  const foil = useCollectionStore(
    ({ collectionCardsFoil }) => collectionCardsFoil
  );
  const suggestions = result?.suggestions;
  const cards = useMemo(() => {
    const rows = [...Object.values(nonFoil), ...Object.values(foil)];
    return cardsSuggested(suggestions ?? []).map((card) => ({
      ...card,
      owned: chooseOwnedPrinting(card, rows),
    }));
  }, [suggestions, nonFoil, foil]);
  const { data: printings } = useQuery({
    queryKey: [...SUGGESTED_PRINTINGS_KEY, deckId, cards],
    queryFn: () => printingsOfSuggestions(deckId, cards),
    enabled: !isLoading && cards.length > 0,
    retry: false,
    // Asked again when the rule or a pin changes, never on its own.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  return useMemo(
    () =>
      result && printings
        ? {
            ...result,
            suggestions: priceSuggestions(result.suggestions, {
              printings,
              maxPerCard,
            }),
          }
        : result,
    [result, printings, maxPerCard]
  );
}
