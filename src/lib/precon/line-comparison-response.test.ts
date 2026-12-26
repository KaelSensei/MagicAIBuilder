// @vitest-environment node
import { describe, expect, it } from "vitest";
import { comparePrecons } from "@/lib/deck/precon-comparison";
import type { LineComparison } from "./line-comparison";
import { lineComparisonResponse } from "./line-comparison-response";

function lineWith(colourIdentity: "read" | "unavailable"): LineComparison {
  const comparison = comparePrecons(
    [
      {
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
      },
    ],
    "c16",
    new Map([
      [
        "c16-one",
        {
          listVersion: 1,
          colourIdentity:
            colourIdentity === "read"
              ? { value: ["W"], asOf: "2026-12-25" }
              : "unavailable",
        },
      ],
    ])
  );
  if (comparison.kind !== "compared") throw new Error("fixture");
  return { comparison, setName: null, listsReadOn: "2026-11-20", faces: {} };
}

describe("lineComparisonResponse", () => {
  it("answers a complete line, which shared caches may keep ten minutes", async () => {
    const line = lineWith("read");

    const response = await lineComparisonResponse("c16", async () => line);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(line);
    expect(response.headers.get("Cache-Control")).toBe(
      "public, s-maxage=600, stale-while-revalidate=60"
    );
  });

  it("answers a line with a missing signal without letting anyone keep it", async () => {
    const response = await lineComparisonResponse("c16", async () =>
      lineWith("unavailable")
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("answers 404 for a line the catalogue does not hold", async () => {
    const response = await lineComparisonResponse("xyz", async () => null);

    expect(response.status).toBe(404);
  });
});
