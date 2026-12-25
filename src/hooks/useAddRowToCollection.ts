"use client";
/**
 * "Add to my collection" from a deck row (I-37): one copy of the row's
 * printing, through the collection store's own `addToCollection`, with the
 * fields the search results' quick add sends (`QuickAddCollectionButton`).
 *
 * Collection context, client hook. The store resolves with the write's outcome
 * and keeps the collection as it was when it failed. Once the session has ended
 * no retry can work, and the toast links to sign-in instead.
 *
 * @module hooks/useAddRowToCollection
 */
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import { useToastStore } from "@/hooks/useToast";
import { signedOutToast } from "@/hooks/signed-out-toast";
import { useCollectionStore } from "@/lib/collection/store";
import type { DeckCard } from "@/lib/deck/types";

/**
 * Adds one copy of a deck row's printing to the player's collection.
 *
 * @param card - the deck row; `scryfallId` names its printing
 * @returns `add`, which saves the copy and shows the outcome, and `failed`,
 *   true while the last add has not been saved and a retry can help
 */
export function useAddRowToCollection(card: DeckCard) {
  const t = useTranslations("builder.rowAddElsewhere");
  const name = useLocalizedDeckName(card.name);
  const addToCollection = useCollectionStore((s) => s.addToCollection);
  const [failed, setFailed] = useState(false);

  const add = useCallback(async () => {
    const outcome = await addToCollection({
      scryfallId: card.scryfallId ?? card.id,
      name: card.name,
      quantity: 1,
      price: card.price,
      imageUri: card.imageUri,
    });
    const { sessionEnded } = useCollectionStore.getState();
    setFailed(outcome === "failed" && !sessionEnded);
    const toast = useToastStore.getState();
    if (outcome === "failed") {
      toast.add(
        "error",
        sessionEnded ? signedOutToast(name) : t("collectionFailed", { name })
      );
    } else {
      toast.add("success", t("addedToCollection", { name }));
    }
  }, [addToCollection, card, name, t]);

  return { add, failed };
}
