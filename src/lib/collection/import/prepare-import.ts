/**
 * Takes a collection file from its confirmed columns to what the preview shows
 * (I-26 requirement 3): the cards it holds, and everything that was left out,
 * merged or not kept.
 *
 * Collection context, application. It writes nothing.
 *
 * @module collection/import/prepare-import
 */
import type { CollectionCard } from "@/lib/collection/types";
import type { ColumnMapping, ImportFile } from "./import-file";
import { importCards, type ImportCard } from "./import-plan";
import {
  readImportRows,
  type ImportRowsRead,
  type LeftOutRow,
} from "./import-rows";
import {
  resolvePrintings,
  type ResolvePrintingsInput,
} from "./resolve-printings";

/** A file read against the catalog, ready to be compared with a collection. */
export interface PreparedImport extends Pick<
  ImportRowsRead,
  "conditions" | "notKept"
> {
  /** One entry per printing and finish. */
  readonly cards: readonly ImportCard[];
  /** Every row that is not imported, in the file's order. */
  readonly leftOut: readonly LeftOutRow[];
}

/**
 * @param input.owned - the player's collection: its printings are not looked up again
 * @param input.onProgress - called with how many of the file's rows are settled
 * @throws when the catalog does not answer or the signal is aborted
 */
export async function prepareImport({
  file,
  mapping,
  owned,
  onProgress,
  ...lookup
}: Omit<ResolvePrintingsInput, "rows" | "owned"> & {
  readonly file: ImportFile;
  readonly mapping: ColumnMapping;
  readonly owned: readonly CollectionCard[];
}): Promise<PreparedImport> {
  const read = readImportRows(file, mapping);
  const { found, leftOut } = await resolvePrintings({
    ...lookup,
    rows: read.rows,
    owned,
    onProgress: (settled) => onProgress?.(read.leftOut.length + settled),
  });
  return {
    cards: importCards(found),
    leftOut: [...read.leftOut, ...leftOut].sort((a, b) => a.line - b.line),
    conditions: read.conditions,
    notKept: read.notKept,
  };
}
