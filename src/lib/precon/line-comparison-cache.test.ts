/**
 * `next/cache` is replaced because outside a request there is no data cache;
 * the stand-in keeps answers as Next does.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { comparePrecons } from "@/lib/deck/precon-comparison";
import { dataCache } from "@/test/data-cache-stand-in";
import type { Catalogue, PreconVersion } from "./catalogue";
import type { LineComparison } from "./line-comparison";

vi.mock(import("next/cache"), () => import("@/test/data-cache-stand-in"));

import { keptTenMinutes } from "./line-comparison-cache";

const DECK: PreconVersion = {
  id: "c16-one",
  version: 1,
  setCode: "c16",
  name: "Stalwart Unity",
  commanderOracleId: "commander",
  setName: "Commander set",
  commanders: [{ name: "Its commander", colorIdentity: [] }],
  releaseDate: "2016-11-11",
  sourceUrl: "https://mtgjson.com/sets/c16/",
  sourceReadAt: "2026-11-20",
  cards: [{ scryfallId: "commander", quantity: 1, zone: "commander" }],
};

function lineOf(catalogue: Catalogue, isComplete: boolean): LineComparison {
  const comparison = comparePrecons(
    catalogue,
    "c16",
    new Map(
      catalogue.map(({ id, version }) => [
        id,
        {
          listVersion: version,
          colourIdentity: isComplete
            ? ({ value: ["W"], asOf: "2026-12-25" } as const)
            : ("unavailable" as const),
        },
      ])
    )
  );
  if (comparison.kind !== "compared") throw new Error("fixture");
  return { comparison, setName: null, listsReadOn: "2026-11-20", faces: {} };
}

afterEach(() => dataCache.reset());

describe("keptTenMinutes", () => {
  it("reads a complete line once for every visitor of the next ten minutes", async () => {
    const load = vi.fn(async () => lineOf([DECK], true));
    const cached = keptTenMinutes([DECK], load);

    const first = await cached("c16");

    expect(await cached("c16")).toEqual(first);
    expect(load).toHaveBeenCalledTimes(1);
    expect(dataCache.wraps[0]?.options).toEqual({ revalidate: 600 });
  });

  it("shows an incomplete line but reads it again at the next visit", async () => {
    const load = vi
      .fn(async () => lineOf([DECK], true))
      .mockResolvedValueOnce(lineOf([DECK], false));
    const cached = keptTenMinutes([DECK], load);

    expect(await cached("c16")).toEqual(lineOf([DECK], false));
    expect(await cached("c16")).toEqual(lineOf([DECK], true));
  });

  // I-106 AC-106-101: a correction replaces the kept copy at once.
  it("does not serve a corrected list from the copy of the earlier version", async () => {
    const corrected = [DECK, { ...DECK, version: 2 }];
    await keptTenMinutes([DECK], async () => lineOf([DECK], true))("c16");

    const line = await keptTenMinutes(corrected, async () =>
      lineOf(corrected, true)
    )("c16");

    expect(line?.comparison.decks[0]?.version).toBe(2);
  });

  it("keeps nothing for an address that names no line", async () => {
    const load = vi.fn(async () => null);

    expect(await keptTenMinutes([DECK], load)("no-such-line")).toBeNull();
    expect(dataCache.size).toBe(0);
    expect(load).not.toHaveBeenCalled();
  });

  it("lets a failure of the read through", async () => {
    const load = async () => {
      throw new Error("database gone");
    };

    await expect(keptTenMinutes([DECK], load)("c16")).rejects.toThrow(
      "database gone"
    );
  });
});
