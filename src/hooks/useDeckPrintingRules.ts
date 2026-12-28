"use client";
/**
 * The printing rule of the open deck and the player's own, as the Deck Price panel and its dialog
 * read them (I-57 slice 10).
 *
 * Deck building (client). One answer for each deck, kept under its id. It is asked again each time
 * the panel or the dialog opens, because the player may have changed their rule in Settings.
 *
 * @module hooks/useDeckPrintingRules
 */
import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { DeckPrintingRules } from "@/lib/printing/deck-printing-rule";
import { SUGGESTED_PRINTINGS_KEY } from "./suggested-printings-key";

const rulesKey = (deckId: string) => ["deck-printing-rule", deckId] as const;

/** @param deckId - a deck of the signed-in player, never a guest's */
export function useDeckPrintingRules(deckId: string) {
  return useQuery({
    queryKey: rulesKey(deckId),
    queryFn: async () => {
      // On demand: the builder's first load has no room for it.
      const { fetchDeckPrintingRules } =
        await import("@/lib/printing/deck-printing-rule-requests");
      return fetchDeckPrintingRules(deckId);
    },
    retry: false,
    staleTime: 0,
  });
}

/** @returns what replaces the answer kept for a deck once the server has saved a change of it */
export function useKeepDeckPrintingRules(deckId: string) {
  const queryClient = useQueryClient();
  return useCallback(
    async (rules: DeckPrintingRules): Promise<void> => {
      // An answer asked before the save would hide it.
      await queryClient.cancelQueries({ queryKey: rulesKey(deckId) });
      queryClient.setQueryData(rulesKey(deckId), rules);
      void queryClient.invalidateQueries({ queryKey: SUGGESTED_PRINTINGS_KEY });
    },
    [queryClient, deckId]
  );
}
