import { describe, expect, it } from "vitest";
import type { PlatformCardReader } from "@/lib/scryfall/card-platform-lookup";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { DeckComboQuery } from "@/modules/combos";
import type { Catalogue, PreconVersion } from "./catalogue";
import {
  hasUnavailableCells,
  makeLoadLineComparison,
  type LineComparisonPorts,
} from "./line-comparison";

const COMMANDER = aScryfallCard({
  id: "aaaaaaaa-0000-4000-8000-000000000001",
  name: "Kynaios and Tiro of Meletis",
  set: "c16",
  set_name: "Commander 2016",
  color_identity: ["W", "U"],
});
const SOL_RING = aScryfallCard({
  id: "bbbbbbbb-0000-4000-8000-000000000002",
  name: "Sol Ring",
});

function precon(overrides: Partial<PreconVersion> = {}): PreconVersion {
  return {
    id: "c16-one",
    version: 1,
    setCode: "c16",
    name: "Stalwart Unity",
    commanderOracleId: "kynaios-oracle",
    setName: "Commander set",
    commanders: [{ name: "Its commander", colorIdentity: [] }],
    releaseDate: "2016-11-11",
    sourceUrl: "https://mtgjson.com/sets/c16/",
    sourceReadAt: "2026-11-20",
    cards: [
      { scryfallId: COMMANDER.id, quantity: 1, zone: "commander" },
      { scryfallId: SOL_RING.id, quantity: 1, zone: "main" },
    ],
    ...overrides,
  };
}

const LINE: Catalogue = [
  precon(),
  precon({ id: "c16-two", name: "Entropic Uprising" }),
  precon({ id: "cmm-one", setCode: "cmm" }),
];

/** A reader that knows some cards and remembers what it was asked. */
function readerKnowing(cards: readonly ScryfallCard[]) {
  const asked: (readonly string[])[] = [];
  const reader: PlatformCardReader = {
    read: async (ids) => {
      asked.push(ids);
      return {
        kind: "read",
        cards: cards.filter(({ id }) => ids.includes(id)),
      };
    },
  };
  return { asked, reader };
}

function load(ports: Partial<LineComparisonPorts> = {}) {
  return makeLoadLineComparison({
    catalogue: LINE,
    cards: readerKnowing([COMMANDER, SOL_RING]).reader,
    combosOf: async () => [],
    now: () => new Date("2026-12-25T10:00:00Z"),
    ...ports,
  });
}

describe("makeLoadLineComparison", () => {
  it("compares the decks of the line with their face commander, in one read of the cards", async () => {
    const { asked, reader } = readerKnowing([COMMANDER, SOL_RING]);

    const line = await load({ cards: reader })("c16");

    expect(asked).toEqual([[COMMANDER.id, SOL_RING.id]]);
    expect(line?.comparison.decks.map((deck) => deck.name)).toEqual([
      "Stalwart Unity",
      "Entropic Uprising",
    ]);
    expect(line?.setName).toBe("Commander 2016");
    expect(line?.faces["c16-two"]).toEqual({
      name: "Kynaios and Tiro of Meletis",
      imageUri: `https://cards.scryfall.io/grid/front/a/a/${COMMANDER.id}.webp`,
    });
    expect(line && hasUnavailableCells(line.comparison)).toBe(false);
  });

  it("finds no line for a set code the catalogue does not hold, and reads no card", async () => {
    const { asked, reader } = readerKnowing([]);

    expect(await load({ cards: reader })("xyz")).toBeNull();
    expect(asked).toEqual([]);
  });

  it("names the line after its own set only, not after a reprint's", async () => {
    const reprint = { ...COMMANDER, set: "plst", set_name: "The List" };

    const line = await load({
      cards: readerKnowing([reprint, SOL_RING]).reader,
    })("c16");

    expect(line?.setName).toBeNull();
  });

  it("reads the cards of the latest version of a corrected list only", async () => {
    const { asked, reader } = readerKnowing([COMMANDER, SOL_RING]);
    const corrected = precon({
      version: 2,
      sourceReadAt: "2026-11-22",
      cards: [{ scryfallId: COMMANDER.id, quantity: 1, zone: "commander" }],
    });

    const line = await load({
      cards: reader,
      catalogue: [precon(), corrected],
    })("c16");

    expect(asked).toEqual([[COMMANDER.id]]);
    expect(line?.listsReadOn).toBe("2026-11-22");
  });

  it("keeps the decks and their pictures when Scryfall refuses the read", async () => {
    const line = await load({
      cards: { read: async () => ({ kind: "blocked", retryAfterMs: 1000 }) },
    })("c16");

    expect(line && hasUnavailableCells(line.comparison)).toBe(true);
    expect(line?.setName).toBeNull();
    expect(line?.faces["c16-one"]).toEqual({
      name: null,
      imageUri: `https://cards.scryfall.io/grid/front/a/a/${COMMANDER.id}.webp`,
    });
  });

  it("looks each complete list up once for combos, by name", async () => {
    const queries: DeckComboQuery[] = [];

    await load({
      combosOf: async (query) => {
        queries.push(query);
        return [];
      },
    })("c16");

    const query = {
      commanders: ["Kynaios and Tiro of Meletis"],
      main: ["Sol Ring"],
    };
    expect(queries).toEqual([query, query]);
  });

  it("looks no combo up for a list with a card that could not be read", async () => {
    const queries: DeckComboQuery[] = [];

    await load({
      cards: readerKnowing([COMMANDER]).reader,
      combosOf: async (query) => {
        queries.push(query);
        return [];
      },
    })("c16");

    expect(queries).toEqual([]);
  });
});
