import { describe, expect, it } from "vitest";
import type { Combo } from "@/modules/combos";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { PreconCardLine, PreconVersion } from "./catalogue";
import { lineSignalsOf, type ReadList } from "./line-signals";

const KYNAIOS = aScryfallCard({
  id: "kynaios",
  name: "Kynaios and Tiro of Meletis",
  type_line: "Legendary Creature — Human Soldier",
  color_identity: ["G", "R", "U", "W"],
});
const SOL_RING = aScryfallCard({ id: "sol-ring", name: "Sol Ring" });
const RHYSTIC_STUDY = aScryfallCard({
  id: "rhystic",
  name: "Rhystic Study",
  color_identity: ["U"],
  game_changer: true,
});
const COMBO: Combo = {
  id: "1-2",
  cards: ["Sol Ring", "Rhystic Study"],
  effects: ["Win the game"],
  description: "",
  isInfinite: true,
  prerequisites: { otherPieces: [], conditions: [], manaNeeded: "" },
  startZones: {},
  standaloneResults: ["Win the game"],
  manaValueNeeded: 1,
  bracketTag: "ruthless",
};

function line(
  card: ScryfallCard,
  zone: PreconCardLine["zone"] = "main"
): PreconCardLine {
  return { scryfallId: card.id, quantity: 1, zone };
}

function precon(cards: readonly PreconCardLine[]): PreconVersion {
  return {
    id: "c16-stalwart-unity",
    version: 2,
    setCode: "c16",
    name: "Stalwart Unity",
    commanderOracleId: "kynaios-oracle",
    setName: "Commander set",
    commanders: [{ name: "Its commander", colorIdentity: [] }],
    releaseDate: "2016-11-11",
    sourceUrl: "https://mtgjson.com/sets/c16/",
    sourceReadAt: "2026-11-20",
    cards,
  };
}

function read(
  cards: readonly ScryfallCard[],
  combos: ReadList["combos"] = []
): ReadList {
  return {
    cards: new Map(cards.map((card) => [card.id, card])),
    combos,
    readOn: "2026-12-25",
  };
}

const LIST = precon([line(KYNAIOS, "commander"), line(RHYSTIC_STUDY)]);

describe("lineSignalsOf", () => {
  // CR 903.4: the commander's colour identity bounds the deck.
  it("reads the colour identity from the command zone, in WUBRG order", () => {
    const signals = lineSignalsOf(LIST, read([KYNAIOS, RHYSTIC_STUDY]));

    expect(signals.listVersion).toBe(2);
    expect(signals.colourIdentity).toEqual({
      value: ["W", "U", "R", "G"],
      asOf: "2026-12-25",
    });
  });

  it("joins the identities of two commanders", () => {
    const red = aScryfallCard({ id: "red", color_identity: ["R"] });
    const white = aScryfallCard({ id: "white", color_identity: ["W"] });

    const signals = lineSignalsOf(
      precon([line(red, "commander"), line(white, "commander")]),
      read([red, white])
    );

    expect(signals.colourIdentity).toMatchObject({ value: ["W", "R"] });
  });

  it("reads the Bracket 3 floor and the Game Changer that sets it", () => {
    const signals = lineSignalsOf(LIST, read([KYNAIOS, RHYSTIC_STUDY]));

    expect(signals.bracketFloors).toMatchObject({
      asOf: "2026-12-25",
      floor: 3,
      rows: expect.arrayContaining([
        expect.objectContaining({
          rule: "gameChangers",
          count: 1,
          cards: ["Rhystic Study"],
        }),
      ]),
    });
  });

  it("counts the two-card combos the lookup found", () => {
    const signals = lineSignalsOf(
      precon([line(KYNAIOS, "commander"), line(SOL_RING), line(RHYSTIC_STUDY)]),
      read([KYNAIOS, SOL_RING, RHYSTIC_STUDY], [COMBO])
    );

    expect(signals.bracketFloors).toMatchObject({
      floor: 4,
      rows: expect.arrayContaining([
        expect.objectContaining({ rule: "twoCardCombos", count: 1 }),
      ]),
    });
  });

  it("says the combos were not checked when their lookup failed", () => {
    const signals = lineSignalsOf(LIST, read([KYNAIOS, RHYSTIC_STUDY], null));

    expect(signals.bracketFloors).toMatchObject({
      floor: 3,
      rows: expect.arrayContaining([
        expect.objectContaining({
          rule: "twoCardCombos",
          status: "notChecked",
          reason: "comboDataUnavailable",
        }),
      ]),
    });
  });

  it("gives no floor for a list with a card that could not be read", () => {
    const signals = lineSignalsOf(LIST, read([KYNAIOS]));

    expect(signals.bracketFloors).toBe("unavailable");
    expect(signals.colourIdentity).toMatchObject({
      value: ["W", "U", "R", "G"],
    });
  });

  it("gives no colour identity when a commander could not be read", () => {
    const signals = lineSignalsOf(LIST, read([RHYSTIC_STUDY]));

    expect(signals.colourIdentity).toBe("unavailable");
  });
});
