import { describe, expect, it } from "vitest";
import { readImportFile } from "./import-file";
import { leftOutCsv } from "./left-out-csv";

describe("leftOutCsv", () => {
  it("writes the left-out rows as the file had them, under its header, ready to be corrected and imported", () => {
    const read = readImportFile('Count,Name,Edition,Collector Number\n1,Opt,xln,65\n2,"Borrowing 100,000 Arrows",c17,75\n3,=cmd(),xln,1\n');
    if (!read.ok) throw new Error(read.reason);

    const csv = leftOutCsv(read.file, [{ line: 3 }, { line: 4 }]);

    // A cell a spreadsheet would run as a formula is written as text.
    expect(csv).toBe('"Count","Name","Edition","Collector Number"\n"2","Borrowing 100,000 Arrows","c17","75"\n"3","\'=cmd()","xln","1"\n');
  });
});
