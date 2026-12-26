"use client";
/**
 * The deck store's `addCard`, for a press in the builder: an add the deck refuses is never silent.
 *
 * @module hooks/useAddCardWithNotice
 */
import { useCallback } from "react";
import { useRefusedAddNotice } from "@/hooks/useRefusedAddNotice";
import { useDeckStore, type DeckStore } from "@/lib/deck/store";

/**
 * Returns the store's add, which also tells the player why when the card is refused.
 *
 * @returns A stable function that takes what `addCard` takes and answers what it answers; a failed
 *   save is told by the store itself
 */
export function useAddCardWithNotice(): DeckStore["addCard"] {
  const addCard = useDeckStore((state) => state.addCard);
  const noticeRefusal = useRefusedAddNotice();

  return useCallback<DeckStore["addCard"]>(
    async (card, addition) => {
      const result = await addCard(card, addition);
      if (result.kind === "at-copy-limit" || result.kind === "basic-land-held")
        noticeRefusal(card.name, result);
      return result;
    },
    [addCard, noticeRefusal]
  );
}
