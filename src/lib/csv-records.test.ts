import { describe, expect, it } from "vitest";
import { csvSeparatorOf, normalizeFileText, parseCsvRecords } from "./csv-records";

describe("parseCsvRecords", () => {
  it("keeps separators, line breaks and doubled quotes inside a quoted field, and numbers records by file line", () => {
    const text = 'Name,Note\n"Jace, the Mind Sculptor","two\nlines"\n\n"Kongming, ""Sleeping Dragon""",x';

    expect(parseCsvRecords(text)).toEqual([
      { line: 1, fields: ["Name", "Note"] },
      { line: 2, fields: ["Jace, the Mind Sculptor", "two\nlines"] },
      { line: 5, fields: ['Kongming, "Sleeping Dragon"', "x"] },
    ]);
  });

  it("splits on the separator it is given, and leaves the others in the field", () => {
    expect(parseCsvRecords("Name;Price\nSol Ring;1,50", ";")).toEqual([
      { line: 1, fields: ["Name", "Price"] },
      { line: 2, fields: ["Sol Ring", "1,50"] },
    ]);
  });
});

describe("csvSeparatorOf", () => {
  it.each([
    ["a comma", "Name,Quantity,Foil", ","],
    ["a semicolon", "Name;Quantity;Foil", ";"],
    ["a tab", "Name\tQuantity\tFoil", "\t"],
    ["a semicolon when a quoted heading holds commas", '"Name, as printed, in full";Quantity;Foil', ";"],
    ["a comma for a heading of one column", "Name", ","],
  ])("reads %s from the heading", (_name, heading, separator) => {
    expect(csvSeparatorOf(`${heading}\n1,2,3;4;5;6`)).toBe(separator);
  });
});

describe("normalizeFileText", () => {
  it("drops the byte order mark and makes every line ending the same", () => {
    expect(normalizeFileText("\uFEFFName\r\nSol Ring\rOpt\n\n")).toBe("Name\nSol Ring\nOpt");
  });
});
