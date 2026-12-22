/**
 * The Scryfall lookup of a decklist whose lines may name a printing (I-62
 * slice 1, I-57 requirement 3.2).
 *
 * Sociable: the real parser, batching and Scryfall client; MSW answers the
 * collection endpoint as live Scryfall did on 2026-12-22: it finds a printing
 * by set code (any case) and collector number (exact case), a card by its name
 * or front face, and echoes the rest in `not_found`.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { parseTextDecklist } from "@/lib/deck/import";
import { __resetRateLimiter } from "@/lib/scryfall/client";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { CardLookupError } from "./card-lookup-error";
import { lookUpDecklist } from "./import-lookup";

/** A printing as Scryfall sends it, its id made of its set and number. */
function aPrinting(name: string, set: string, number: string): ScryfallCard {
  return aScryfallCard({
    id: `${set}-${number}`,
    name,
    set,
    collector_number: number,
  });
}

/** What Scryfall knows; the first printing of a name is the one a name finds. */
const CATALOG: readonly ScryfallCard[] = [
  aPrinting("Sol Ring", "msc", "210"),
  aPrinting("Sol Ring", "c21", "263"),
  aPrinting("Arcane Signet", "eld", "331"),
  aPrinting("Fountain of Renewal", "plst", "M19-235"),
  aPrinting("Lightning Greaves", "cmm", "396"),
  aPrinting("Fire // Ice", "dmr", "215"),
];

const COLLECTION_REQUEST = z.object({
  identifiers: z.array(
    z.object({
      name: z.string().optional(),
      set: z.string().optional(),
      collector_number: z.string().optional(),
    })
  ),
});
type Identifier = z.infer<typeof COLLECTION_REQUEST>["identifiers"][number];

/** The identifiers of each request, in order. */
const requests: Identifier[][] = [];

function find({ name, set, collector_number }: Identifier) {
  if (name === undefined) {
    return CATALOG.find(
      (card) => card.set === set && card.collector_number === collector_number
    );
  }
  return (
    CATALOG.find((card) => card.name.split(" // ")[0] === name) ??
    (name.startsWith("Card ") ? aPrinting(name, "tst", name) : undefined)
  );
}

const server = setupMsw(
  http.post("*/cards/collection", async ({ request }) => {
    const { identifiers } = COLLECTION_REQUEST.parse(await request.json());
    requests.push(identifiers);
    return HttpResponse.json({
      object: "list",
      not_found: identifiers.filter((identifier) => !find(identifier)),
      data: identifiers.flatMap((identifier) => find(identifier) ?? []),
    });
  })
);

beforeEach(() => {
  requests.length = 0;
});

afterEach(() => {
  __resetRateLimiter();
});

/** Looks up a pasted decklist. */
const lookUp = (text: string) => lookUpDecklist(parseTextDecklist(text));

describe("lookUpDecklist", () => {
  it("asks for a named printing by set and number, and for nothing else", async () => {
    const lookup = await lookUp("1 Sol Ring (C21) 263");

    expect(requests).toEqual([[{ set: "c21", collector_number: "263" }]]);
    expect(lookup.cards.map((card) => card.id)).toEqual(["c21-263"]);
    expect(lookup).toMatchObject({ missingNames: [], fallbacks: [] });
  });

  it("asks by name for a line with no printing, as before", async () => {
    const lookup = await lookUp("1 Sol Ring");

    expect(requests).toEqual([[{ name: "Sol Ring" }]]);
    expect(lookup.cards.map((card) => card.id)).toEqual(["msc-210"]);
    expect(lookup.fallbacks).toEqual([]);
  });

  it("falls back to the name, and says so, when the printing does not exist", async () => {
    const lookup = await lookUp("1 Sol Ring (C21) 9999");

    expect(requests).toEqual([
      [{ set: "c21", collector_number: "9999" }],
      [{ name: "Sol Ring" }],
    ]);
    expect(lookup.cards.map((card) => card.id)).toEqual(["msc-210"]);
    expect(lookup.fallbacks).toEqual([
      {
        name: "Sol Ring",
        printing: { setCode: "c21", collectorNumber: "9999" },
      },
    ]);
  });

  it("falls back to the name when the printing belongs to another card", async () => {
    const lookup = await lookUp("1 Lightning Greaves (PLST) M19-235");

    expect(lookup.cards.map((card) => card.name)).toEqual([
      "Lightning Greaves",
    ]);
    expect(lookup.fallbacks.map((line) => line.name)).toEqual([
      "Lightning Greaves",
    ]);
  });

  it("lists a card found neither by printing nor by name once, as not found", async () => {
    const lookup = await lookUp("1 Not A Card (C21) 9999");

    expect(lookup).toMatchObject({
      cards: [],
      missingNames: ["Not A Card"],
      fallbacks: [],
    });
  });

  it("lists a line that fell back once, however often the decklist repeats it", async () => {
    const lookup = await lookUp(
      "1 Sol Ring (C21) 9999\nSideboard\n1 sol ring (c21) 9999\n1 Sol Ring (C21) 8888"
    );

    expect(
      lookup.fallbacks.map(
        ({ name, printing }) => `${name} ${printing.collectorNumber}`
      )
    ).toEqual(["Sol Ring 9999", "Sol Ring 8888"]);
  });

  it("matches a double-faced card's printing by its front face, its full name or Magic Online's spelling", async () => {
    const lookup = await lookUp(
      "1 Fire (DMR) 215\n1 Fire // Ice (DMR) 215\n1 Fire/Ice (DMR) 215"
    );

    expect(requests).toEqual([[{ set: "dmr", collector_number: "215" }]]);
    expect(lookup).toMatchObject({ missingNames: [], fallbacks: [] });
  });

  it("sends at most 75 printings, then at most 75 names, per request", async () => {
    const lookup = await lookUp(
      Array.from(
        { length: 80 },
        (_, index) => `1 Card ${index} (XXX) ${index}`
      ).join("\n")
    );

    expect(requests.map((identifiers) => identifiers.length)).toEqual([
      75, 5, 75, 5,
    ]);
    expect(lookup.cards).toHaveLength(80);
    expect(lookup.fallbacks).toHaveLength(80);
  });

  it("reports a printing lookup Scryfall did not answer as a card lookup failure", async () => {
    server.use(http.post("*/cards/collection", () => HttpResponse.error()));

    await expect(lookUp("1 Sol Ring (C21) 263")).rejects.toBeInstanceOf(
      CardLookupError
    );
  });
});
