/**
 * Reads the records of a CSV file a player chose.
 *
 * Shared kernel, pure: the decklist import (`import/decklist-file-csv`) and the
 * collection import (`collection/import`) read their files here.
 *
 * Fields follow RFC 4180 (https://www.rfc-editor.org/rfc/rfc4180, read
 * 2026-11-21): a quoted field may hold separators, line breaks and `""` for one
 * quote, so `"Jace, the Mind Sculptor"` stays one name. The scan is a single
 * linear pass, so a hostile file cannot stall the page.
 *
 * Not responsible for: what the columns mean, or writing CSV (`@/lib/csv`).
 *
 * @module csv-records
 */

/** One CSV record and the 1-based file line it starts on. */
export interface CsvRecord {
  readonly line: number;
  readonly fields: readonly string[];
}

/** What stands between two fields of a file. */
export type CsvSeparator = "," | ";" | "\t";

/** Drops a byte-order mark, makes every line ending `\n` and trims trailing blank lines. */
export function normalizeFileText(text: string): string {
  return text.replace(/^\uFEFF/, "").replaceAll(/\r\n?/g, "\n").trimEnd();
}

/** Scanner state while the records are read. */
interface CsvScan {
  readonly separator: CsvSeparator;
  readonly records: CsvRecord[];
  fields: string[];
  field: string;
  quoted: boolean;
  line: number;
  recordLine: number;
}

/**
 * Splits CSV text into records (RFC 4180), dropping blank records.
 *
 * @param text - CSV text with `\n` line endings
 * @param separator - what stands between two fields; a comma when left out
 */
export function parseCsvRecords(
  text: string,
  separator: CsvSeparator = ","
): readonly CsvRecord[] {
  const scan: CsvScan = {
    separator,
    records: [],
    fields: [],
    field: "",
    quoted: false,
    line: 1,
    recordLine: 1,
  };
  for (let index = 0; index < text.length; index++) {
    const char = text.charAt(index);
    if (scan.quoted) {
      index += readQuotedChar(scan, char, text.charAt(index + 1));
    } else {
      readPlainChar(scan, char);
    }
  }
  endRecord(scan);
  return scan.records;
}

/** @returns how many extra characters were consumed (1 for an escaped `""`) */
function readQuotedChar(scan: CsvScan, char: string, next: string): number {
  if (char !== '"') {
    if (char === "\n") scan.line++;
    scan.field += char;
    return 0;
  }
  if (next === '"') {
    scan.field += '"';
    return 1;
  }
  scan.quoted = false;
  return 0;
}

function readPlainChar(scan: CsvScan, char: string): void {
  if (char === '"' && scan.field === "") {
    scan.quoted = true;
  } else if (char === scan.separator) {
    scan.fields.push(scan.field);
    scan.field = "";
  } else if (char === "\n") {
    endRecord(scan);
    scan.line++;
    scan.recordLine = scan.line;
  } else {
    scan.field += char;
  }
}

function endRecord(scan: CsvScan): void {
  const fields = [...scan.fields, scan.field];
  scan.fields = [];
  scan.field = "";
  if (fields.some((field) => field.trim() !== "")) scan.records.push({ line: scan.recordLine, fields });
}

const SEPARATORS: readonly CsvSeparator[] = [",", ";", "\t"];

/**
 * The separator of a file, read from its heading: the one that splits it into
 * the most columns. A spreadsheet set to a language that writes decimals with a
 * comma saves its CSV with semicolons.
 *
 * @param text - the file's text, line endings already `\n`
 * @returns a comma when no separator splits the heading
 */
export function csvSeparatorOf(text: string): CsvSeparator {
  let widest: { separator: CsvSeparator; columns: number } = {
    separator: ",",
    columns: 1,
  };
  for (const separator of SEPARATORS) {
    const columns = headingOf(text, separator).length;
    if (columns > widest.columns) widest = { separator, columns };
  }
  return widest.separator;
}

/** The fields of the first record. Only the start of the file is read: a heading is short. */
function headingOf(text: string, separator: CsvSeparator): readonly string[] {
  return parseCsvRecords(text.slice(0, 10_000), separator)[0]?.fields ?? [];
}
