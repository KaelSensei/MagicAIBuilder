"use client";
/**
 * The set of each owned printing, read from Scryfall while the player needs it
 * and remembered by this browser (I-06).
 *
 * Collection context, client hook. Loaded on demand with the dialog that lists
 * the sets. Each answer brings the next question, 75 printings at a time, so a
 * collection of 20,000 different cards takes over two minutes the first time;
 * leaving keeps what was read.
 *
 * @module hooks/usePrintingSets
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  printingsToRead,
  type PrintingSets,
} from "@/lib/collection/collection-sets";
import { scryfallPrintingCatalog } from "@/lib/collection/import/scryfall-printing-catalog";
import {
  rememberedPrintingSets,
  rememberPrintingSets,
} from "@/lib/collection/printing-sets-memory";
import { readNextPrintingSets } from "@/lib/collection/printing-sets-reader";
import type { CollectionCard } from "@/lib/collection/types";
import { logger } from "@/lib/logger";

/** What is known of the printings' sets, and how the reading goes. */
export interface PrintingSetsReading {
  readonly known: PrintingSets;
  /** How many owned printings have an answer, of `total`. */
  readonly read: number;
  readonly total: number;
  /** Scryfall did not answer. Nothing more is asked before `retry`. */
  readonly failed: boolean;
  readonly retry: () => void;
}

/**
 * @param rows - every owned row; the same list until one of them changes
 * @param wanted - whether the sets are needed now; nothing is asked otherwise
 */
export function usePrintingSets(
  rows: readonly CollectionCard[],
  wanted: boolean
): PrintingSetsReading {
  const [known, setKnown] = useState(rememberedPrintingSets);
  const [failed, setFailed] = useState(false);
  const total = useMemo(
    () => new Set(rows.map((row) => row.scryfallId)).size,
    [rows]
  );
  const missing = useMemo(() => printingsToRead(rows, known), [rows, known]);

  useEffect(() => {
    if (!wanted || failed || missing.length === 0) return;
    let left = false;
    const readNext = async () => {
      try {
        const answers = await readNextPrintingSets(
          missing,
          scryfallPrintingCatalog()
        );
        if (left) return;
        const next = new Map([...known, ...answers]);
        rememberPrintingSets(
          next,
          rows.map((row) => row.scryfallId)
        );
        setKnown(next);
      } catch (error) {
        if (left) return;
        logger.error("Reading the sets failed", "usePrintingSets", error);
        setFailed(true);
      }
    };
    void readNext();
    return () => {
      left = true;
    };
  }, [wanted, failed, missing, known, rows]);

  const retry = useCallback(() => setFailed(false), []);
  return { known, read: total - missing.length, total, failed, retry };
}
