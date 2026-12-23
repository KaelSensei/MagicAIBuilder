/**
 * The rows an import leaves out, as a CSV the player can correct and import.
 *
 * Collection context, domain: pure.
 *
 * @module collection/import/left-out-csv
 */
import { csvText } from "@/lib/csv";
import type { ImportFile } from "./import-file";
import type { LeftOutRow } from "./import-rows";

/**
 * @param file - the file the rows come from
 * @param leftOut - the rows to write, by their line
 * @returns those rows with every column of the file, under its header; cells a
 *   spreadsheet would run as a formula are written as text
 */
export function leftOutCsv(
  { header, records }: Pick<ImportFile, "header" | "records">,
  leftOut: readonly Pick<LeftOutRow, "line">[]
): string {
  const lines = new Set(leftOut.map(({ line }) => line));
  const rows = records
    .filter(({ line }) => lines.has(line))
    .map(({ fields }) => fields);
  return [header, ...rows]
    .map((cells) => `${cells.map(csvText).join(",")}\n`)
    .join("");
}
