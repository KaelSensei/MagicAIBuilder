import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  MAX_IMPORT_ROWS,
  mappingProblem,
  readImportFile,
  type ImportField,
  type ImportFile,
} from "./import-file";

/** One app's real export; `fixtures/README.md` says where it comes from. */
function realExport(app: string): string {
  return readFileSync(
    path.join(import.meta.dirname, "fixtures", `${app}-real-export.csv`),
    "utf8"
  );
}

function readFile(text: string): ImportFile {
  const read = readImportFile(text);
  if (!read.ok) throw new Error(`refused: ${read.reason}`);
  return read.file;
}

/** The heading each field is read from. */
function headingsRead(file: ImportFile): Partial<Record<ImportField, string>> {
  return Object.fromEntries(
    Object.entries(file.mapping).flatMap(([field, column]) =>
      column === null ? [] : [[field, file.header[column]]]
    )
  );
}

describe("readImportFile, on real exports", () => {
  it.each([
    ["manabox", 41, { scryfallId: "Scryfall ID", setCode: "Set code", collectorNumber: "Collector number", name: "Name", quantity: "Quantity", finish: "Foil", condition: "Condition" }],
    ["moxfield", 43, { setCode: "Edition", collectorNumber: "Collector Number", name: "Name", quantity: "Count", finish: "Foil", condition: "Condition" }],
    ["archidekt", 43, { scryfallId: "Scryfall ID", setCode: "Edition Code", collectorNumber: "Collector Number", name: "Name", quantity: "Quantity", finish: "Finish", condition: "Condition" }],
    // Deckbox writes set codes and card numbers of its own, so neither is read unless the player asks.
    ["deckbox", 41, { scryfallId: "Scryfall ID", name: "Name", quantity: "Count", finish: "Foil", condition: "Condition" }],
  ])("recognises %s and reads its columns", (app, atLeast, columns) => {
    const file = readFile(realExport(app));

    expect(file.source).toBe(app);
    expect(file.records.length).toBeGreaterThanOrEqual(atLeast);
    expect(headingsRead(file)).toEqual(columns);
  });
});

describe("readImportFile", () => {
  it("reads the whole-collection export of ManaBox, whose binder type tells lists from binders", () => {
    const file = readFile("Binder Name,Binder Type,Name,Set code,Set name,Collector number,Foil,Rarity,Quantity,ManaBox ID,Scryfall ID\nWants,list,Sol Ring,C21,Commander 2021,263,normal,uncommon,1,1,");

    expect(file.source).toBe("manabox");
    expect(headingsRead(file).binderType).toBe("Binder Type");
  });

  it("falls back to a plain table, matching common headings without regard to case or spaces", () => {
    const file = readFile("Qty ; CARD NAME;Set;Card Number;Notes\n1;Sol Ring;c21;263;x");

    expect(file.source).toBe("table");
    expect(headingsRead(file)).toEqual({ quantity: "Qty", name: "CARD NAME", setCode: "Set", collectorNumber: "Card Number" });
  });

  it.each<[ImportField, readonly string[]]>([
    ["scryfallId", ["Scryfall ID", "scryfall_id", "ScryfallId"]],
    ["setCode", ["Set code", "set_code", "Edition Code", "Set", "Edition"]],
    ["collectorNumber", ["Collector number", "collector_number", "Card Number", "Number"]],
    ["name", ["Name", "Card name", "Card"]],
    ["quantity", ["Quantity", "Count", "Qty", "Amount"]],
    ["finish", ["Finish", "Foil", "Printing"]],
  ])("finds the %s column of a plain table under each of its usual headings", (field, headings) => {
    expect(headings.map((heading) => headingsRead(readFile(`Notes,${heading}\nx,1`)))).toEqual(
      headings.map((heading) => ({ [field]: heading }))
    );
  });

  it("reads this app's own export", () => {
    const file = readFile("Name,Quantity,Foil,Condition,Price (USD),Scryfall ID");

    expect(headingsRead(file)).toEqual({ name: "Name", quantity: "Quantity", finish: "Foil", condition: "Condition", scryfallId: "Scryfall ID" });
  });

  it("skips the separator line some programs write first", () => {
    const file = readFile('"sep=;"\nName;Quantity\nSol Ring;1');

    expect(file.header).toEqual(["Name", "Quantity"]);
    expect(file.records).toEqual([{ line: 3, fields: ["Sol Ring", "1"] }]);
  });

  it("refuses an empty file, and a file with more rows than one import takes", () => {
    expect(readImportFile("\uFEFF\n\n")).toEqual({ ok: false, reason: "empty" });
    const rows = (count: number) => `Name,Quantity\n${"Sol Ring,1\n".repeat(count)}`;
    expect(readImportFile(rows(MAX_IMPORT_ROWS)).ok).toBe(true);
    expect(readImportFile(rows(MAX_IMPORT_ROWS + 1))).toEqual({ ok: false, reason: "too-many-rows" });
  });
});

describe("mappingProblem", () => {
  const { mapping } = readFile("Name,Quantity,Set,Number,Scryfall ID\nSol Ring,1,c21,263,");

  it("accepts a count with a Scryfall id, or with a set code and a number", () => {
    expect(mappingProblem({ ...mapping, setCode: null, collectorNumber: null, name: null })).toBeNull();
    expect(mappingProblem({ ...mapping, scryfallId: null, name: null })).toBeNull();
  });

  it("asks for the count, then for the printing", () => {
    expect(mappingProblem({ ...mapping, quantity: null })).toBe("no-quantity");
    expect(mappingProblem({ ...mapping, scryfallId: null, collectorNumber: null })).toBe("no-printing");
    expect(mappingProblem({ ...mapping, scryfallId: null, setCode: null })).toBe("no-printing");
  });
});
