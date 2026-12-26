/**
 * Gives a meaning to each row of a collection file, with the columns the player
 * confirmed (I-26 requirements 1 to 4).
 *
 * Collection context, domain: pure. A row is read or left out with its reason,
 * never repaired: a guessed count or finish would change what the player is said
 * to own. What the collection has no field for is counted per column, so the
 * preview can name it.
 *
 * @module collection/import/import-rows
 */
import type { CsvRecord } from "@/lib/csv-records";
import type { CardCondition } from "@/lib/collection/types";
import { isScryfallId } from "@/lib/scryfall/scryfall-id";
import { readCondition } from "./import-conditions";
import type { ColumnMapping, ImportField, ImportFile } from "./import-file";

/** A finish as the exports write it; the collection keeps etched copies as foil. */
export type ImportFinish = "nonfoil" | "foil" | "etched";

/** One row the import could read. It names a printing by id, by set and number, or not at all. */
export interface ImportRow {
  /** The file line the row starts on. */
  readonly line: number;
  /** Lower-cased, as Scryfall writes it; null when the file gives none. */
  readonly scryfallId: string | null;
  /** Lower-cased; null, as the number is, unless the row gives both. */
  readonly setCode: string | null;
  readonly collectorNumber: string | null;
  /** Empty when the file gives none. */
  readonly name: string;
  /** 1 to {@link MAX_ROW_COPIES}. */
  readonly quantity: number;
  readonly finish: ImportFinish;
  readonly condition: CardCondition | null;
}

/** Why a row cannot be imported. The last four are found while its card is looked up. */
export type LeftOutReason =
  | "unreadable-count"
  | "unknown-finish"
  | "not-owned"
  | "ambiguous-printing"
  | "unknown-printing"
  | "other-card"
  | "not-found";

/** A row the import leaves out. */
export interface LeftOutRow {
  readonly line: number;
  /** Empty when the file gives none. */
  readonly name: string;
  readonly reason: LeftOutReason;
}

/** How one word of the condition column was read. */
export interface ConditionReading {
  readonly written: string;
  /** Null when the word is not a condition: those rows carry none. */
  readonly readAs: CardCondition | null;
  readonly rows: number;
}

/** A column the collection has no field for, and how many rows fill it. */
export interface NotKeptColumn {
  readonly heading: string;
  readonly rows: number;
}

/** A file's rows, and all that was not kept as it was written. */
export interface ImportRowsRead {
  readonly rows: readonly ImportRow[];
  readonly leftOut: readonly LeftOutRow[];
  /** Only the words the collection writes differently, or cannot read. */
  readonly conditions: readonly ConditionReading[];
  readonly notKept: readonly NotKeptColumn[];
}

/**
 * The most copies one row may count. {@link MAX_IMPORT_ROWS} rows of it still
 * add up to less than a collection row holds (`MAX_COLLECTION_QUANTITY`).
 */
export const MAX_ROW_COPIES = 99_999;

const COUNT = /^\d{1,5}$/;

/** Scryfall's set codes: letters and digits, `30a` to `pmkm`. A set's name is not one. */
const SET_CODE = /^[a-z\d]{2,6}$/;

const FINISHES: ReadonlyMap<string, ImportFinish> = new Map([
  ["", "nonfoil"],
  ["normal", "nonfoil"],
  ["regular", "nonfoil"],
  ["nonfoil", "nonfoil"],
  ["non-foil", "nonfoil"],
  ["no", "nonfoil"],
  ["false", "nonfoil"],
  ["0", "nonfoil"],
  ["foil", "foil"],
  ["yes", "foil"],
  ["true", "foil"],
  ["1", "foil"],
  ["etched", "etched"],
  ["foil_etched", "etched"],
  ["etched foil", "etched"],
]);

/**
 * Headings that describe the printing or its price, not the player's copy: the
 * collection takes those from Scryfall, so nothing is lost with them.
 */
const PRINTING_HEADINGS: ReadonlySet<string> = new Set([
  "set name",
  "set code",
  "set",
  "edition",
  "edition name",
  "edition code",
  "collector number",
  "card number",
  "rarity",
  "manabox id",
  "multiverse id",
  "mtgo id",
  "printing id",
  "printing note",
  "promo",
  "textless",
  "type",
  "cost",
  "price",
  "price (usd)",
  "purchase price currency",
  "tcgplayer id",
  "image url",
  "last updated",
  "last modified",
]);

/** What a flag column holds when the flag is off, and a language column for English. */
const UNFILLED: ReadonlySet<string> = new Set(["", "false", "no", "0"]);
const ENGLISH: ReadonlySet<string> = new Set(["en", "english"]);

/**
 * Reads every row of a file.
 *
 * @param file - the file as `readImportFile` returned it
 * @param mapping - the columns the player confirmed
 */
export function readImportRows(
  file: ImportFile,
  mapping: ColumnMapping
): ImportRowsRead {
  const rows: ImportRow[] = [];
  const leftOut: LeftOutRow[] = [];
  const conditions = new Map<string, ConditionReading>();
  for (const record of file.records) {
    const cell = cellReader(record, mapping);
    const read = readRow(record.line, cell, file);
    if ("reason" in read) {
      leftOut.push(read);
      continue;
    }
    rows.push(read);
    countCondition(conditions, cell("condition"), read.condition);
  }
  return {
    rows,
    leftOut,
    conditions: [...conditions.values()],
    notKept: notKeptColumns(file, mapping),
  };
}

type CellReader = (field: ImportField) => string;

/** Reads a record's cells by field, trimmed; empty for a field that has no column. */
function cellReader(record: CsvRecord, mapping: ColumnMapping): CellReader {
  return (field) => {
    const column = mapping[field];
    return column === null ? "" : (record.fields[column] ?? "").trim();
  };
}

function readRow(
  line: number,
  cell: CellReader,
  file: ImportFile
): ImportRow | LeftOutRow {
  const name = cell("name");
  // ManaBox lists are "for cards that you may want to track but don't necessarily own"
  // (https://manabox.app/guides/collection/getting-started/, read 2026-12-23).
  if (cell("binderType").toLowerCase() === "list") {
    return { line, name, reason: "not-owned" };
  }
  const quantity = readCount(cell("quantity"));
  if (quantity === null) return { line, name, reason: "unreadable-count" };
  const finish = FINISHES.get(cell("finish").toLowerCase());
  if (finish === undefined) return { line, name, reason: "unknown-finish" };
  return {
    line,
    ...printingNamed(cell),
    name,
    quantity,
    finish,
    condition: readCondition(cell("condition"), file.source),
  };
}

function readCount(written: string): number | null {
  if (!COUNT.test(written)) return null;
  const count = Number(written);
  return count > 0 ? count : null;
}

function printingNamed(
  cell: CellReader
): Pick<ImportRow, "scryfallId" | "setCode" | "collectorNumber"> {
  const id = cell("scryfallId").toLowerCase();
  const setCode = cell("setCode").toLowerCase();
  const collectorNumber = cell("collectorNumber");
  const hasBoth = SET_CODE.test(setCode) && collectorNumber !== "";
  return {
    scryfallId: isScryfallId(id) ? id : null,
    setCode: hasBoth ? setCode : null,
    collectorNumber: hasBoth ? collectorNumber : null,
  };
}

/** Counts a word of the condition column, unless it is the collection's own word or empty. */
function countCondition(
  counted: Map<string, ConditionReading>,
  written: string,
  readAs: CardCondition | null
): void {
  if (written === "" || written === readAs) return;
  const rows = (counted.get(written)?.rows ?? 0) + 1;
  counted.set(written, { written, readAs, rows });
}

function notKeptColumns(
  file: ImportFile,
  mapping: ColumnMapping
): readonly NotKeptColumn[] {
  const read = new Set(Object.values(mapping));
  return file.header.flatMap((heading, column) => {
    const key = heading.toLowerCase();
    if (heading === "" || read.has(column) || PRINTING_HEADINGS.has(key)) {
      return [];
    }
    const rows = file.records.filter(({ fields }) =>
      isFilled(key, (fields[column] ?? "").trim().toLowerCase())
    ).length;
    return rows === 0 ? [] : [{ heading, rows }];
  });
}

function isFilled(heading: string, value: string): boolean {
  if (heading === "language" && ENGLISH.has(value)) return false;
  return !UNFILLED.has(value);
}
