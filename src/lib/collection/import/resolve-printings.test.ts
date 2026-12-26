import { describe, expect, it } from "vitest";
import type { ImportRow } from "./import-rows";
import { resolvePrintings } from "./resolve-printings";
import { aPrinting, inMemoryPrintingCatalog } from "./testing/in-memory-printing-catalog";

const SOL_RING = aPrinting();
const DELVER = aPrinting({
  scryfallId: "00000000-0000-4000-8000-000000000002",
  setCode: "isd",
  collectorNumber: "51",
  name: "Delver of Secrets // Insectile Aberration",
});
const VAULT = aPrinting({ scryfallId: "00000000-0000-4000-8000-000000000003", setCode: "all", collectorNumber: "107", name: "Lim-Dûl's Vault" });

function aRow(overrides: Partial<ImportRow> = {}): ImportRow {
  return { line: 2, scryfallId: null, setCode: null, collectorNumber: null, name: "Sol Ring", quantity: 1, finish: "nonfoil", condition: null, ...overrides };
}

function resolve(rows: readonly ImportRow[], extra: Partial<Parameters<typeof resolvePrintings>[0]> = {}) {
  const catalog = inMemoryPrintingCatalog([SOL_RING, DELVER, VAULT]);
  return { catalog, result: resolvePrintings({ rows, owned: [], catalog, ...extra }) };
}

describe("resolvePrintings", () => {
  it("takes the Scryfall id first, whatever the set, number and name say", async () => {
    const row = aRow({ scryfallId: SOL_RING.scryfallId, setCode: "isd", collectorNumber: "51", name: "Ring des Sol" });

    const { found, leftOut } = await resolve([row]).result;

    expect(found).toEqual([{ row, printing: SOL_RING }]);
    expect(leftOut).toEqual([]);
  });

  it("falls back to the set and number when the id is unknown or absent", async () => {
    const byNumber = aRow({ setCode: "c21", collectorNumber: "263" });
    const unknownId = { ...byNumber, line: 3, scryfallId: "00000000-0000-4000-8000-00000000dead" };

    const { found } = await resolve([byNumber, unknownId]).result;

    expect(found.map(({ printing }) => printing.name)).toEqual(["Sol Ring", "Sol Ring"]);
  });

  it.each([
    ["the front face alone", DELVER, "Delver of Secrets"],
    ["both faces", DELVER, "Delver of Secrets // Insectile Aberration"],
    ["both faces around one bare slash", DELVER, "Delver of Secrets/Insectile Aberration"],
    ["no accents and a curly apostrophe", VAULT, "lim-dul’s vault"],
  ])("agrees with a name written as %s", async (_name, printing, name) => {
    const row = aRow({ setCode: printing.setCode, collectorNumber: printing.collectorNumber, name });

    expect((await resolve([row]).result).found).toHaveLength(1);
  });

  it("agrees with the name printed on a card in another language", async () => {
    const french = aPrinting({ otherNames: ["Anneau solaire"] });
    const catalog = inMemoryPrintingCatalog([french]);

    const { found } = await resolvePrintings({ rows: [aRow({ setCode: "c21", collectorNumber: "263", name: "Anneau solaire" })], owned: [], catalog });

    expect(found).toHaveLength(1);
  });

  it("leaves out a row whose set and number are another card's", async () => {
    const { found, leftOut } = await resolve([aRow({ setCode: "isd", collectorNumber: "51" })]).result;

    expect(found).toEqual([]);
    expect(leftOut).toEqual([{ line: 2, name: "Sol Ring", reason: "other-card" }]);
  });

  it("reports a row that names a card but no printing as ambiguous, and never picks one", async () => {
    const { found, leftOut } = await resolve([aRow(), aRow({ line: 3, name: "Delver of Secrets // Insectile Aberration" })]).result;

    expect(found).toEqual([]);
    expect(leftOut).toEqual([
      { line: 2, name: "Sol Ring", reason: "ambiguous-printing" },
      { line: 3, name: "Delver of Secrets // Insectile Aberration", reason: "ambiguous-printing" },
    ]);
  });

  it("tells a row whose set and number match nothing from one that gives no number", async () => {
    const { found, leftOut } = await resolve([
      aRow({ setCode: "c21", collectorNumber: "9999" }),
      aRow({ line: 3, setCode: "c21" }),
      aRow({ line: 4, collectorNumber: "263" }),
    ]).result;

    expect(found).toEqual([]);
    expect(leftOut).toEqual([
      { line: 2, name: "Sol Ring", reason: "unknown-printing" },
      { line: 3, name: "Sol Ring", reason: "ambiguous-printing" },
      { line: 4, name: "Sol Ring", reason: "ambiguous-printing" },
    ]);
  });

  it("reports a row nothing matches, and one that names nothing, as not found", async () => {
    const { leftOut } = await resolve([aRow({ name: "Sol Rign" }), aRow({ line: 3, name: "" })]).result;

    expect(leftOut).toEqual([
      { line: 2, name: "Sol Rign", reason: "not-found" },
      { line: 3, name: "", reason: "not-found" },
    ]);
  });

  it("does not ask for a printing the player already owns, and asks once for a repeated one", async () => {
    const repeated = aRow({ scryfallId: DELVER.scryfallId, name: DELVER.name });
    const { catalog, result } = resolve([aRow({ scryfallId: SOL_RING.scryfallId }), repeated, { ...repeated, line: 4 }], { owned: [SOL_RING] });

    expect((await result).found).toHaveLength(3);
    expect(catalog.asked).toEqual([[{ scryfallId: DELVER.scryfallId }]]);
  });

  it("asks for 75 cards at a time and reports the rows it has settled", async () => {
    const rows = Array.from({ length: 80 }, (_, index) => aRow({ line: index + 2, setCode: "c21", collectorNumber: String(index), name: "" }));
    const progress: number[] = [];
    const { catalog, result } = resolve(rows, { onProgress: (settled) => progress.push(settled) });

    await result;

    expect(catalog.asked.map((asks) => asks.length)).toEqual([75, 5]);
    expect(progress).toEqual([75, 80]);
  });

  it("counts as settled the rows that ask nothing, and each row of a repeated card", async () => {
    const repeated = aRow({ scryfallId: DELVER.scryfallId, name: DELVER.name });
    const progress: number[] = [];

    await resolve([aRow({ scryfallId: SOL_RING.scryfallId }), repeated, { ...repeated, line: 4 }], {
      owned: [SOL_RING],
      onProgress: (settled) => progress.push(settled),
    }).result;

    expect(progress).toEqual([3]);
  });

  it("does not count a row as settled while it still has a question", async () => {
    const progress: number[] = [];
    const unknownId = aRow({ scryfallId: "00000000-0000-4000-8000-00000000dead", setCode: "c21", collectorNumber: "263" });

    await resolve([unknownId], { onProgress: (settled) => progress.push(settled) }).result;

    expect(progress).toEqual([0, 1]);
  });

  it("rejects when the catalog does not answer, instead of reporting the cards as not found", async () => {
    const catalog = inMemoryPrintingCatalog([SOL_RING]);
    catalog.failNext();

    await expect(resolvePrintings({ rows: [aRow()], owned: [], catalog })).rejects.toThrow("did not answer");
  });

  it("asks only for what is missing when it is tried again with the answers of the failed attempt", async () => {
    const catalog = inMemoryPrintingCatalog([SOL_RING]);
    const rows = Array.from({ length: 80 }, (_, index) => aRow({ setCode: "c21", collectorNumber: String(index), name: "" }));
    const answers = new Map();
    const failing = resolvePrintings({ rows, owned: [], catalog, answers, onProgress: catalog.failNext });

    await expect(failing).rejects.toThrow("did not answer");
    await resolvePrintings({ rows, owned: [], catalog, answers });

    expect(catalog.asked.map((asks) => asks.length)).toEqual([75, 5, 5]);
  });

  it("stops asking once it is cancelled", async () => {
    const rows = Array.from({ length: 80 }, (_, index) => aRow({ setCode: "c21", collectorNumber: String(index) }));
    const cancel = new AbortController();
    const { catalog, result } = resolve(rows, { signal: cancel.signal, onProgress: () => cancel.abort() });

    await expect(result).rejects.toThrow();
    expect(catalog.asked).toHaveLength(1);
  });
});
