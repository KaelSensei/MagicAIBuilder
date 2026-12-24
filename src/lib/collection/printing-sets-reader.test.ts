/** Which set each printing is from, asked 75 at a time (I-06). */
import { describe, expect, it } from "vitest";
import {
  aPrinting,
  inMemoryPrintingCatalog,
} from "./import/testing/in-memory-printing-catalog";
import { readNextPrintingSets } from "./printing-sets-reader";

const id = (number: number) =>
  `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;

const RING = aPrinting({
  scryfallId: id(1),
  setCode: "c21",
  setName: "Commander 2021",
});

describe("readNextPrintingSets", () => {
  it("answers each printing's set, and none for a printing the catalog does not know", async () => {
    const catalog = inMemoryPrintingCatalog([RING]);

    expect(await readNextPrintingSets([id(1), id(2)], catalog)).toEqual(
      new Map([
        [id(1), { code: "c21", name: "Commander 2021" }],
        [id(2), null],
      ])
    );
  });

  it("asks for 75 printings at most and leaves the others unanswered", async () => {
    const catalog = inMemoryPrintingCatalog([]);
    const ids = Array.from({ length: 76 }, (_, index) => id(index));

    const answers = await readNextPrintingSets(ids, catalog);

    expect(catalog.asked).toEqual([
      ids.slice(0, 75).map((scryfallId) => ({ scryfallId })),
    ]);
    expect([...answers.keys()]).toEqual(ids.slice(0, 75));
  });

  it("does not ask for an id Scryfall would refuse, which would lose the whole batch", async () => {
    const catalog = inMemoryPrintingCatalog([RING]);

    const answers = await readNextPrintingSets(["row-7", id(1)], catalog);

    expect(catalog.asked).toEqual([[{ scryfallId: id(1) }]]);
    expect(answers.get("row-7")).toBeNull();
  });

  it("asks nothing when no id can be asked for", async () => {
    const catalog = inMemoryPrintingCatalog([]);

    expect(await readNextPrintingSets(["row-7"], catalog)).toEqual(
      new Map([["row-7", null]])
    );
    expect(catalog.asked).toEqual([]);
  });

  it("knows no set of a printing that comes without a code", async () => {
    const catalog = inMemoryPrintingCatalog([{ ...RING, setCode: "" }]);

    expect(await readNextPrintingSets([id(1)], catalog)).toEqual(
      new Map([[id(1), null]])
    );
  });

  it("rejects when the catalog does not answer, so no card is said to have no set", async () => {
    const catalog = inMemoryPrintingCatalog([RING]);
    catalog.failNext();

    await expect(readNextPrintingSets([id(1)], catalog)).rejects.toThrow();
  });
});
