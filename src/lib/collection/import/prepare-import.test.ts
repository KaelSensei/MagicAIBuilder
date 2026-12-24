/**
 * A whole file read against the catalog (I-26): what the preview shows of the
 * rows it cannot import, and of the time it takes.
 */
import { describe, expect, it } from "vitest";
import { readImportFile } from "./import-file";
import { prepareImport } from "./prepare-import";
import { aPrinting, inMemoryPrintingCatalog } from "./testing/in-memory-printing-catalog";

function prepare(text: string, onProgress?: (settled: number) => void) {
  const read = readImportFile(text);
  if (!read.ok) throw new Error(`refused: ${read.reason}`);
  return prepareImport({
    file: read.file,
    mapping: read.file.mapping,
    owned: [],
    catalog: inMemoryPrintingCatalog([aPrinting()]),
    onProgress,
  });
}

const FILE = "Name,Quantity,Set,Number\nSol Rign,1,xxx,1\nOpt,none,dom,60\nSol Ring,2,c21,263";

describe("prepareImport", () => {
  it("lists the rows left out in the file's order, whether the file or the catalog left them out", async () => {
    const { cards, leftOut } = await prepare(FILE);

    expect(cards).toEqual([expect.objectContaining({ quantity: 2 })]);
    expect(leftOut).toEqual([
      { line: 2, name: "Sol Rign", reason: "not-found" },
      { line: 3, name: "Opt", reason: "unreadable-count" },
    ]);
  });

  it("counts a row it cannot read as settled, so the progress reaches the whole file", async () => {
    const progress: number[] = [];

    await prepare(FILE, (settled) => progress.push(settled));

    expect(progress.at(-1)).toBe(3);
  });
});
