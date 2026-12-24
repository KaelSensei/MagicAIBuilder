import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readImportFile, type ImportFile } from "./import-file";
import { readImportRows, type ImportRowsRead } from "./import-rows";

function readRows(text: string, change: Partial<ImportFile["mapping"]> = {}): ImportRowsRead {
  const read = readImportFile(text);
  if (!read.ok) throw new Error(`refused: ${read.reason}`);
  return readImportRows(read.file, { ...read.file.mapping, ...change });
}

function realExport(app: string): string {
  return readFileSync(path.join(import.meta.dirname, "fixtures", `${app}-real-export.csv`), "utf8");
}

const MANABOX_HEADER =
  "Binder Name,Binder Type,Name,Set code,Set name,Collector number,Foil,Rarity,Quantity,ManaBox ID,Scryfall ID,Purchase price,Misprint,Altered,Condition,Language,Purchase price currency";
const SOL_RING_ID = "0afa0e33-4804-4b00-b625-c2d6b61090fc";

describe("readImportRows", () => {
  it("reads a ManaBox row: its id, set, number, name, count, finish and condition", () => {
    const { rows, leftOut } = readRows(
      `${MANABOX_HEADER}\nTrades,binder,Sol Ring,C21,Commander 2021,263,foil,uncommon,3,1,${SOL_RING_ID.toUpperCase()},1.5,false,false,near_mint,en,USD`
    );

    expect(leftOut).toEqual([]);
    expect(rows).toEqual([
      { line: 2, scryfallId: SOL_RING_ID, setCode: "c21", collectorNumber: "263", name: "Sol Ring", quantity: 3, finish: "foil", condition: "NM" },
    ]);
  });

  it("leaves out the rows of a ManaBox list, which holds cards the player does not own", () => {
    const { rows, leftOut } = readRows(
      `${MANABOX_HEADER}\nWants,list,Sol Ring,C21,,263,normal,,1,1,${SOL_RING_ID},,,,,,\nDeck,deck,Opt,DOM,,60,normal,,1,1,,,,,,,`
    );

    expect(rows.map((row) => row.name)).toEqual(["Opt"]);
    expect(leftOut).toEqual([{ line: 2, name: "Sol Ring", reason: "not-owned" }]);
  });

  it.each(["", "0", "-1", "1.5", "two", "100000", "1e3"])("leaves out a row whose count is %j", (count) => {
    const { rows, leftOut } = readRows(`Name,Quantity,Scryfall ID\nSol Ring,${count},${SOL_RING_ID}`);

    expect(rows).toEqual([]);
    expect(leftOut).toEqual([{ line: 2, name: "Sol Ring", reason: "unreadable-count" }]);
  });

  it("leaves out a finish it does not know instead of calling it non-foil", () => {
    const finishes = ["", "Normal", "No", "foil", "YES", "etched", "foil_etched", "Cold Foil"];
    const { rows, leftOut } = readRows(
      ["Name,Quantity,Finish", ...finishes.map((finish) => `Sol Ring,1,${finish}`)].join("\n")
    );

    expect(rows.map((row) => row.finish)).toEqual(["nonfoil", "nonfoil", "nonfoil", "foil", "foil", "etched", "etched"]);
    expect(leftOut).toEqual([{ line: 9, name: "Sol Ring", reason: "unknown-finish" }]);
  });

  it.each([
    ["nonfoil", ["", "normal", "regular", "nonfoil", "non-foil", "no", "false", "0"]],
    ["foil", ["foil", "yes", "true", "1"]],
    ["etched", ["etched", "foil_etched", "etched foil"]],
  ])("reads as %s each word the apps write for it", (finish, words) => {
    const { rows } = readRows(
      ["Name,Quantity,Finish", ...words.map((word) => `Sol Ring,1,${word}`)].join("\n")
    );

    expect(rows.map((row) => row.finish)).toEqual(words.map(() => finish));
  });

  it("reads a count of several digits, and cells with spaces around them", () => {
    const { rows } = readRows("Name,Quantity,Set,Number\n Sol Ring , 12 , c21 , 263 ");

    expect(rows[0]).toMatchObject({ name: "Sol Ring", quantity: 12, setCode: "c21", collectorNumber: "263" });
  });

  it("names no printing by a set code without its number", () => {
    const { rows } = readRows(`Name,Quantity,Set,Number,Scryfall ID\nSol Ring,1,c21,,${SOL_RING_ID}`);

    expect(rows[0]).toMatchObject({ scryfallId: SOL_RING_ID, setCode: null, collectorNumber: null });
  });

  it("reads each app's condition on its own scale: Played is MP on Moxfield and HP on ManaBox", () => {
    const moxfield = readRows(realExport("moxfield")).conditions;
    const manabox = readRows(realExport("manabox")).conditions;

    expect(moxfield).toContainEqual({ written: "Played", readAs: "MP", rows: 1 });
    expect(moxfield).toContainEqual({ written: "Good (Lightly Played)", readAs: "LP", rows: 1 });
    expect(manabox).toContainEqual({ written: "played", readAs: "HP", rows: 2 });
    expect(manabox).toContainEqual({ written: "excellent", readAs: "LP", rows: 1 });
  });

  it("keeps a row whose condition it cannot read, without a condition, and reports the word", () => {
    const { rows, conditions } = readRows("Name,Quantity,Condition\nSol Ring,1,Sealed\nOpt,1,NM\nOpt,1,");

    expect(rows.map((row) => row.condition)).toEqual([null, "NM", null]);
    // "NM" is this app's own word, so there is nothing to report about it.
    expect(conditions).toEqual([{ written: "Sealed", readAs: null, rows: 1 }]);
  });

  it("names the columns the collection cannot hold, with how many rows fill them", () => {
    const { notKept } = readRows(
      `${MANABOX_HEADER}\nA,binder,Sol Ring,C21,Commander 2021,263,foil,uncommon,3,1,${SOL_RING_ID},1.5,false,true,near_mint,ja,USD\nA,binder,Opt,DOM,Dominaria,60,normal,common,1,2,,,false,false,near_mint,en,USD`
    );

    // Set name, rarity and the app's own id describe the printing, which is kept.
    expect(notKept).toEqual([
      { heading: "Binder Name", rows: 2 },
      { heading: "Purchase price", rows: 1 },
      { heading: "Altered", rows: 1 },
      { heading: "Language", rows: 1 },
    ]);
  });

  it("reads every row of the four real exports", () => {
    for (const app of ["manabox", "moxfield", "archidekt", "deckbox"]) {
      const { rows, leftOut, conditions } = readRows(realExport(app));
      expect(leftOut).toEqual([]);
      expect(rows.length).toBeGreaterThan(40);
      expect(conditions.filter(({ readAs }) => readAs === null)).toEqual([]);
    }
  });

  it("does not take a set name for a set code, nor a word for a Scryfall id", () => {
    const { rows } = readRows("Name,Quantity,Set,Number,Scryfall ID\nSol Ring,1,Commander 2021,263,none");

    expect(rows[0]).toMatchObject({ scryfallId: null, setCode: null, collectorNumber: null });
  });
});
