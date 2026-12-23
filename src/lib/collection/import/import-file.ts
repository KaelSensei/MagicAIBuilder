/**
 * Reads a collection file into rows of text, recognises the app that wrote it
 * and proposes which column holds what (I-26 requirement 1).
 *
 * Collection context, domain: pure. The proposal is only that: the import dialog
 * shows it and the player may change any column before a row is read
 * (`import-rows.ts`).
 *
 * The headings come from real exports, kept in `fixtures/` with their source,
 * and from ManaBox's guide (https://manabox.app/guides/collection/import-export/,
 * read 2026-12-23). Columns are found by heading, never by position: ManaBox adds
 * columns over time, and Archidekt and Deckbox let the player pick them.
 *
 * @module collection/import/import-file
 */
import {
  csvSeparatorOf,
  normalizeFileText,
  parseCsvRecords,
  type CsvRecord,
} from "@/lib/csv-records";

/** The largest file one import reads. A 20,000-row ManaBox export is about 3 MB. */
export const MAX_IMPORT_FILE_BYTES = 10_000_000;

/** The most rows one import reads, heading aside. */
export const MAX_IMPORT_ROWS = 20_000;

/** What the import reads from a file, surest printing key first. */
export const IMPORT_FIELDS = [
  "scryfallId",
  "setCode",
  "collectorNumber",
  "name",
  "quantity",
  "finish",
  "condition",
  "binderType",
] as const;

/** One of {@link IMPORT_FIELDS}. */
export type ImportField = (typeof IMPORT_FIELDS)[number];

/** The column each field is read from, counted from 0; null when it is not read. */
export type ColumnMapping = Readonly<Record<ImportField, number | null>>;

/** The apps whose export is recognised, and `table` for any other CSV file. */
export type ImportSource =
  | "manabox"
  | "moxfield"
  | "archidekt"
  | "deckbox"
  | "table";

/** A file read into text, before any row is given a meaning. */
export interface ImportFile {
  readonly source: ImportSource;
  readonly header: readonly string[];
  /** The rows under the heading, each with the file line it starts on. */
  readonly records: readonly CsvRecord[];
  /** The columns proposed for this file. */
  readonly mapping: ColumnMapping;
}

/** A file read, or why it was refused. */
export type ImportFileRead =
  | { readonly ok: true; readonly file: ImportFile }
  | { readonly ok: false; readonly reason: "empty" | "too-many-rows" };

/** The headings a field may carry, lower-cased, the surest first. */
type FieldHeadings = Readonly<Partial<Record<ImportField, readonly string[]>>>;

interface KnownSource {
  readonly source: ImportSource;
  /** Headings that together tell this app's export from the others. */
  readonly signature: readonly string[];
  readonly columns: FieldHeadings;
}

const KNOWN_SOURCES: readonly KnownSource[] = [
  {
    source: "manabox",
    signature: ["manabox id"],
    columns: {
      scryfallId: ["scryfall id"],
      setCode: ["set code"],
      collectorNumber: ["collector number"],
      name: ["name"],
      quantity: ["quantity"],
      finish: ["foil"],
      condition: ["condition"],
      binderType: ["binder type"],
    },
  },
  {
    // Moxfield writes no Scryfall id; its edition is Scryfall's set code.
    source: "moxfield",
    signature: ["tradelist count", "edition", "collector number"],
    columns: {
      setCode: ["edition"],
      collectorNumber: ["collector number"],
      name: ["name"],
      quantity: ["count"],
      finish: ["foil"],
      condition: ["condition"],
    },
  },
  {
    // Deckbox writes edition codes and card numbers of its own: its real export
    // gives 741 for Scryfall's `741z`, another printing of the same card. Read as
    // Scryfall's they would name a wrong printing, so only its optional
    // "Scryfall ID" column is proposed.
    source: "deckbox",
    signature: ["tradelist count", "edition", "card number"],
    columns: {
      scryfallId: ["scryfall id"],
      name: ["name"],
      quantity: ["count"],
      finish: ["foil"],
      condition: ["condition"],
    },
  },
  {
    source: "archidekt",
    signature: ["edition code", "finish"],
    columns: {
      scryfallId: ["scryfall id"],
      setCode: ["edition code"],
      collectorNumber: ["collector number"],
      name: ["name"],
      quantity: ["quantity"],
      finish: ["finish"],
      condition: ["condition"],
    },
  },
];

/** The headings a plain table may use, this app's own collection export included. */
const TABLE_COLUMNS: FieldHeadings = {
  scryfallId: ["scryfall id", "scryfall_id", "scryfallid"],
  setCode: ["set code", "set_code", "edition code", "set", "edition"],
  collectorNumber: [
    "collector number",
    "collector_number",
    "card number",
    "number",
  ],
  name: ["name", "card name", "card"],
  quantity: ["quantity", "count", "qty", "amount"],
  finish: ["finish", "foil", "printing"],
  condition: ["condition"],
};

/** The line Excel and Dragon Shield write above the heading to name the separator. */
const SEPARATOR_LINE = /^"?sep=[,;\t]"?\n/i;

/**
 * Reads a file's text.
 *
 * @param text - the whole file, as the browser decoded it
 * @returns the file with its proposed columns; or `empty` when it holds no
 *   heading, `too-many-rows` past {@link MAX_IMPORT_ROWS}
 */
export function readImportFile(text: string): ImportFileRead {
  const [header, ...records] = recordsOf(normalizeFileText(text));
  if (header === undefined) return { ok: false, reason: "empty" };
  if (records.length > MAX_IMPORT_ROWS) {
    return { ok: false, reason: "too-many-rows" };
  }
  const headings = header.fields.map(normalizedHeading);
  const known = KNOWN_SOURCES.find(({ signature }) =>
    signature.every((heading) => headings.includes(heading))
  );
  return {
    ok: true,
    file: {
      source: known?.source ?? "table",
      header: header.fields.map((heading) => heading.trim()),
      records,
      mapping: proposedMapping(headings, known?.columns ?? TABLE_COLUMNS),
    },
  };
}

/** Why no row can be read with these columns, or null when they are enough. */
export type MappingProblem = "no-quantity" | "no-printing";

/**
 * Whether the columns can name printings and count them. A name alone cannot:
 * it stands for every printing of the card, so each row would be left out.
 */
export function mappingProblem(mapping: ColumnMapping): MappingProblem | null {
  if (mapping.quantity === null) return "no-quantity";
  const hasSetAndNumber =
    mapping.setCode !== null && mapping.collectorNumber !== null;
  return mapping.scryfallId === null && !hasSetAndNumber ? "no-printing" : null;
}

/** The file's records, their line numbers kept when a separator line comes first. */
function recordsOf(text: string): readonly CsvRecord[] {
  const separatorLine = SEPARATOR_LINE.exec(text)?.[0] ?? "";
  const table = text.slice(separatorLine.length);
  const records = parseCsvRecords(table, csvSeparatorOf(table));
  if (separatorLine === "") return records;
  return records.map((record) => ({ ...record, line: record.line + 1 }));
}

function normalizedHeading(heading: string): string {
  return heading.trim().toLowerCase();
}

function proposedMapping(
  headings: readonly string[],
  columns: FieldHeadings
): ColumnMapping {
  const columnOf = (field: ImportField): number | null =>
    columns[field]
      ?.map((heading) => headings.indexOf(heading))
      .find((column) => column >= 0) ?? null;
  return {
    scryfallId: columnOf("scryfallId"),
    setCode: columnOf("setCode"),
    collectorNumber: columnOf("collectorNumber"),
    name: columnOf("name"),
    quantity: columnOf("quantity"),
    finish: columnOf("finish"),
    condition: columnOf("condition"),
    binderType: columnOf("binderType"),
  };
}
