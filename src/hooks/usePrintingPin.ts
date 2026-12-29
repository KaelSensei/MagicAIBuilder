"use client";
/**
 * Pins a printing of the card shown in the printing selector, or removes its pin (I-57 slice 11,
 * requirement 5.2).
 *
 * Deck building (client). It writes the player's pin and no deck. What adding the card gives is kept
 * by `useRulePick`: a pin saved replaces that answer at once, a pin removed asks for it again.
 *
 * @module hooks/usePrintingPin
 */
import { useCallback, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { PickedPrinting } from "@/lib/printing/ask-printing-rule";
import {
  pinPrinting,
  unpinPrinting,
  type PinRefusal,
} from "@/lib/printing/printing-pin-requests";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { SUGGESTED_PRINTINGS_KEY } from "./suggested-printings-key";
import { pickKey } from "./useRulePick";

/** What the last press came to. A pin saved shows as the pick itself. */
export type PinNews =
  | { readonly kind: "saving" }
  | { readonly kind: "unpinned"; readonly printing: ScryfallCard }
  | { readonly kind: "refused"; readonly why: PinRefusal };

/** The pin of one card. */
export interface PrintingPinControl {
  readonly news: PinNews | null;
  /**
   * Pins a printing, or removes its pin; a press during another does nothing. Undefined for a guest
   * and where the printing does not enter a deck.
   */
  readonly toggle:
    ((printing: ScryfallCard, isPinned: boolean) => void) | undefined;
}

export function usePrintingPin({
  cardName,
  isForDeck,
}: {
  readonly cardName: string;
  readonly isForDeck: boolean;
}): PrintingPinControl {
  const queryClient = useQueryClient();
  const deckId = useDeckStore(({ activeDeckId }) => activeDeckId);
  const [news, setNews] = useState<PinNews | null>(null);
  const isSaving = useRef(false);

  const press = useCallback(
    async (
      printing: ScryfallCard,
      isPinned: boolean
    ): Promise<PinNews | null> => {
      const key = pickKey(deckId, cardName);
      if (isPinned) {
        const why = await unpinPrinting(printing.id);
        if (why) return { kind: "refused", why };
        void queryClient.invalidateQueries({
          queryKey: SUGGESTED_PRINTINGS_KEY,
        });
        await queryClient.cancelQueries({ queryKey: key });
        queryClient.setQueryData<PickedPrinting>(key, { isPinLost: false });
        void queryClient.invalidateQueries({ queryKey: key });
        return { kind: "unpinned", printing };
      }
      const outcome = await pinPrinting(printing.id);
      if (outcome.kind === "refused") return outcome;
      void queryClient.invalidateQueries({ queryKey: SUGGESTED_PRINTINGS_KEY });
      // An answer asked before the pin would hide it.
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<PickedPrinting>(key, {
        columns: outcome.columns,
        isPinLost: false,
      });
      return null;
    },
    [queryClient, deckId, cardName]
  );
  const toggle = useCallback(
    (printing: ScryfallCard, isPinned: boolean) => {
      if (isSaving.current) return;
      isSaving.current = true;
      setNews({ kind: "saving" });
      void press(printing, isPinned)
        .then(setNews)
        .finally(() => (isSaving.current = false));
    },
    [press]
  );

  const canPin = isForDeck && deckId !== null && !isGuestDeckId(deckId);
  return { news, toggle: canPin ? toggle : undefined };
}
