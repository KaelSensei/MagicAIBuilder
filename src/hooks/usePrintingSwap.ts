"use client";
/**
 * "Change art" on the collection page: the printing selector for one owned
 * row, and the row's move to the printing picked in it.
 *
 * Collection context, client hook.
 *
 * @module hooks/usePrintingSwap
 */
import { useCallback, useState } from "react";
import { useCollectionRowWrites } from "@/hooks/useCollectionRowWrites";
import type { CollectionCard } from "@/lib/collection/types";
import type { ScryfallCard } from "@/lib/scryfall/types";

type RowWrites = ReturnType<typeof useCollectionRowWrites>;

/** The row whose printings are shown, and its card as Scryfall knows it. */
interface SwapInProgress {
  readonly row: CollectionCard;
  readonly card: ScryfallCard;
}

/** The selector's card, and its handlers. */
export interface PrintingSwap {
  /** The card whose printings to show; `null` while the selector is closed. */
  readonly card: ScryfallCard | null;
  /** Opens the selector on a row, or says that its printings could not be loaded. */
  readonly open: (row: CollectionCard) => Promise<void>;
  readonly select: (printing: ScryfallCard) => Promise<void>;
  readonly close: () => void;
}

/** @param writes - the page's row edits, which report a printing that was not saved */
export function usePrintingSwap({
  changePrinting,
  reportPrintingsLoadFailure,
}: Pick<
  RowWrites,
  "changePrinting" | "reportPrintingsLoadFailure"
>): PrintingSwap {
  const [swap, setSwap] = useState<SwapInProgress | null>(null);

  const open = useCallback(
    async (row: CollectionCard) => {
      try {
        const { getCardById } = await import("@/lib/scryfall/client");
        setSwap({ row, card: await getCardById(row.scryfallId) });
      } catch {
        reportPrintingsLoadFailure(row);
      }
    },
    [reportPrintingsLoadFailure]
  );

  const close = useCallback(() => setSwap(null), []);

  const select = useCallback(
    async (printing: ScryfallCard) => {
      if (!swap) return;
      // Closed first, so a slow save never closes a selector opened meanwhile.
      setSwap(null);
      await changePrinting(swap.row, printing);
    },
    [swap, changePrinting]
  );

  return { card: swap?.card ?? null, open, select, close };
}
