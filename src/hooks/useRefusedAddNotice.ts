"use client";
/**
 * The builder's notice for an add the deck refused (I-37): an info toast that names the card, says
 * nothing was added, and says why or where to go on.
 *
 * One notice for every way a card reaches the editor, so the player reads the same sentence
 * whether the card was dropped or pasted from another site, or added from the search panel.
 * The messages live under `builder.externalDrop` because the outside drop was the first add to
 * report a refusal (#1871).
 *
 * @module hooks/useRefusedAddNotice
 */
import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { useToastStore } from "@/hooks/useToast";
import type { CardAdditionRefusal } from "@/lib/deck/card-addition";

/** Shows why the deck did not take the named card. */
export type RefusedAddNotice = (
  cardName: string,
  refusal: CardAdditionRefusal
) => void;

/**
 * Returns the function that tells the player why the add they asked for changed nothing.
 *
 * @returns A stable notice function; it raises one info toast per call
 */
export function useRefusedAddNotice(): RefusedAddNotice {
  const t = useTranslations("builder.externalDrop");
  const formatName = useTranslations("deck.format.name");
  const addToast = useToastStore((state) => state.add);

  return useCallback<RefusedAddNotice>(
    (cardName, refusal) => {
      switch (refusal.kind) {
        case "at-copy-limit":
          addToast(
            "info",
            t("atCopyLimit", {
              name: cardName,
              format: formatName(refusal.format),
            })
          );
          return;
        case "basic-land-held":
          addToast("info", t("basicLandHeld", { name: cardName }));
          return;
      }
      const unknown: never = refusal;
      return unknown;
    },
    [addToast, t, formatName]
  );
}
