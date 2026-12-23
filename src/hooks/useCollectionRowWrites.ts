"use client";
/**
 * The collection page's edits of one owned row, each of which tells the player
 * when it was not saved (I-06 AC-06-04 and AC-06-101).
 *
 * Collection context, client hook. The store keeps the last confirmed state on
 * a failure; this hook adds the error toast that names the card. The control
 * the player used is still on the row, so using it again is the retry. Once the
 * session has ended no retry can work, and the toast says to sign in instead.
 *
 * @module hooks/useCollectionRowWrites
 */
import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { useToastStore } from "@/hooks/useToast";
import { useCollectionStore } from "@/lib/collection/store";
import type { CollectionCard } from "@/lib/collection/types";
import { getCardImageUri } from "@/lib/scryfall/images";
import { priceUsdOf } from "@/lib/scryfall/price";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** The messages of `collection.notSaved` about one owned row. */
type RowFailure =
  "removed" | "quantity" | "printing" | "printingsLoad" | "signedOut";

/**
 * @returns the row edits, which never reject, and `reportPrintingsLoadFailure`,
 *   which tells the player that a card's printings could not be loaded
 */
export function useCollectionRowWrites() {
  const t = useTranslations("collection.notSaved");
  const removeFromCollection = useCollectionStore(
    (s) => s.removeFromCollection
  );
  const updateQuantity = useCollectionStore((s) => s.updateQuantity);
  const swapPrinting = useCollectionStore((s) => s.swapPrinting);

  const report = useCallback(
    (failure: RowFailure, card: CollectionCard) => {
      useToastStore.getState().add("error", t(failure, { name: card.name }));
    },
    [t]
  );

  const reportNotSaved = useCallback(
    (failure: RowFailure, card: CollectionCard) => {
      const { sessionEnded } = useCollectionStore.getState();
      report(sessionEnded ? "signedOut" : failure, card);
    },
    [report]
  );

  const removeRow = useCallback(
    async (card: CollectionCard) => {
      const outcome = await removeFromCollection(card.id);
      if (outcome === "failed") reportNotSaved("removed", card);
    },
    [removeFromCollection, reportNotSaved]
  );

  const changeQuantity = useCallback(
    async (card: CollectionCard, quantity: number) => {
      const outcome = await updateQuantity(card.id, quantity);
      if (outcome === "failed") reportNotSaved("quantity", card);
    },
    [updateQuantity, reportNotSaved]
  );

  const changePrinting = useCallback(
    async (card: CollectionCard, printing: ScryfallCard) => {
      const outcome = await swapPrinting(card.id, {
        scryfallId: printing.id,
        name: printing.name,
        imageUri: getCardImageUri(printing, "grid"),
        price: priceUsdOf(printing),
      });
      if (outcome === "failed") reportNotSaved("printing", card);
    },
    [swapPrinting, reportNotSaved]
  );

  const reportPrintingsLoadFailure = useCallback(
    (card: CollectionCard) => report("printingsLoad", card),
    [report]
  );

  return {
    removeRow,
    changeQuantity,
    changePrinting,
    reportPrintingsLoadFailure,
  };
}
