/**
 * One precon with its cards, as its own page shows it (I-17 slice 2).
 */
import { describe, expect, it } from "vitest";
import type { PlatformCardReader } from "@/lib/scryfall/card-platform-lookup";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { PreconVersion } from "./catalogue";
import { makeLoadPreconDeck } from "./precon-deck";

const SAI = aScryfallCard({
  id: "aaaaaaaa-0000-4000-8000-000000000001",
  oracle_id: "sai-oracle",
  name: "Sai, Master Thopterist",
  type_line: "Legendary Creature — Human Artificer",
  mana_cost: "{2}{U}",
  color_identity: ["U"],
  set: "fdc",
  set_name: "Foundations Commander",
});
const ISLAND = aScryfallCard({
  id: "bbbbbbbb-0000-4000-8000-000000000002",
  name: "Island",
  type_line: "Basic Land — Island",
  color_identity: ["U"],
});

const KEEN: PreconVersion = {
  id: "fdc-keen",
  version: 1,
  setCode: "fdc",
  name: "Keen Engineering",
  commanderOracleId: "sai-oracle",
  setName: "Commander set",
  commanders: [{ name: "Its commander", colorIdentity: [] }],
  releaseDate: "2026-10-02",
  sourceUrl: "https://example.com/list",
  sourceReadAt: "2026-12-25",
  cards: [
    { scryfallId: SAI.id, quantity: 1, zone: "commander" },
    { scryfallId: ISLAND.id, quantity: 99, zone: "main" },
  ],
};

/** A reader that knows `cards` and remembers what it was asked. */
function readerKnowing(...cards: readonly ScryfallCard[]) {
  const asked: (readonly string[])[] = [];
  const reader: PlatformCardReader = {
    read: async (ids) => {
      asked.push(ids);
      return { kind: "read", cards };
    },
  };
  return { asked, reader };
}

describe("makeLoadPreconDeck", () => {
  it("shows every card of the list, by category, for one read", async () => {
    const { asked, reader } = readerKnowing(ISLAND, SAI);

    const deck = await makeLoadPreconDeck([KEEN], reader)("fdc-keen");

    expect(asked).toEqual([[SAI.id, ISLAND.id]]);
    expect(deck).toMatchObject({
      summary: { name: "Keen Engineering", cardCount: 100 },
      setName: "Foundations Commander",
      commander: { name: "Sai, Master Thopterist" },
      unreadCount: 0,
    });
    expect(deck?.rows).toEqual([
      expect.objectContaining({
        id: SAI.id,
        name: "Sai, Master Thopterist",
        category: "commander",
        isCommander: true,
        manaCost: "{2}{U}",
        quantity: 1,
      }),
      expect.objectContaining({
        id: ISLAND.id,
        name: "Island",
        category: "land",
        isCommander: false,
        quantity: 99,
      }),
    ]);
  });

  it("counts the copies whose card could not be read, rather than showing a short list as whole", async () => {
    const deck = await makeLoadPreconDeck(
      [KEEN],
      readerKnowing(SAI).reader
    )("fdc-keen");

    expect(deck?.rows).toHaveLength(1);
    expect(deck?.unreadCount).toBe(99);
  });

  it("keeps the commander's picture when Scryfall refuses the read", async () => {
    const refused: PlatformCardReader = {
      read: async () => ({ kind: "blocked", retryAfterMs: 1000 }),
    };

    const deck = await makeLoadPreconDeck([KEEN], refused)("fdc-keen");

    expect(deck).toMatchObject({ rows: [], unreadCount: 100, setName: null });
    expect(deck?.commander.name).toBeNull();
    expect(deck?.commander.imageUri).toContain(SAI.id);
  });

  // I-17 1.3: a correction is a new version.
  it("shows the latest version of the list", async () => {
    const corrected = { ...KEEN, version: 2, sourceReadAt: "2027-01-05" };

    const deck = await makeLoadPreconDeck(
      [corrected, KEEN],
      readerKnowing(SAI, ISLAND).reader
    )("fdc-keen");

    expect(deck?.summary.version).toBe(2);
  });

  it("is nothing for an id the catalogue does not hold, and reads no card", async () => {
    const { asked, reader } = readerKnowing(SAI);

    expect(await makeLoadPreconDeck([KEEN], reader)("no-such")).toBeNull();
    expect(asked).toEqual([]);
  });
});
