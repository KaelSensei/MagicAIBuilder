"use client";
/**
 * Takes the whole collection out of its page, as text on the clipboard or as a
 * CSV file, by name, whatever the page filters or orders.
 *
 * Collection context, client hook. The rows are put in order at the press: a
 * collection may hold 20,000 of them, and most visits export none.
 *
 * @module hooks/useCollectionExport
 */
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { formatCollectionText } from "@/lib/collection/collection-text";
import { rowsByName } from "@/lib/collection/collection-view";
import { formatCollectionPrintingCsv } from "@/lib/collection/printing-csv";
import type { CollectionCard } from "@/lib/collection/types";
import { downloadTextFile } from "@/lib/download-text-file";

/** The two exports, and what became of the last copy. */
export interface CollectionExport {
  readonly copied: boolean;
  /** The browser refused the last copy; the page must say so. */
  readonly refused: boolean;
  readonly copyText: () => void;
  readonly downloadCsv: () => void;
}

/** @param rows - every owned row, in any order */
export function useCollectionExport(
  rows: readonly CollectionCard[]
): CollectionExport {
  const [copied, copy, refused] = useCopyToClipboard();
  return {
    copied,
    refused,
    copyText: () => void copy(formatCollectionText(rowsByName(rows))),
    downloadCsv: () =>
      downloadTextFile(
        formatCollectionPrintingCsv(rowsByName(rows)),
        "my-collection.csv",
        "text/csv;charset=utf-8;"
      ),
  };
}
