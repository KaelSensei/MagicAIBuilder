/**
 * What the opening simulation reads from a deck (I-21 slice 2): the library's lands with the
 * colours they make, its spells, the table's rules, or why there is nothing to simulate.
 */
import { describe, expect, it } from "vitest";
import type { TableSize } from "@/lib/deck/cards-drawn";
import type { Deck, DeckCard } from "@/lib/deck/types";
import {
  addedRow,
  FOREST,
  SHATTERSKULL_SMASHING,
} from "@/lib/deck/fixtures/land-shape-cards";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import {
  isSameLibrary,
  readLibrary,
  type SimulatedLibrary,
} from "./simulated-library";

const forests = (quantity: number) =>
  aLand("Forest", "{T}: Add {G}.", quantity);

function aLand(name: string, oracleText: string, quantity = 1): DeckCard {
  return aDeckCard({
    id: name,
    name,
    typeLine: "Land",
    category: "land",
    oracleText,
    quantity,
  });
}

function aSpell(overrides: Partial<DeckCard> = {}): DeckCard {
  return aDeckCard({
    id: "elf",
    name: "Elf",
    typeLine: "Creature — Elf",
    category: "creature",
    manaCost: "{1}{G}",
    cmc: 2,
    ...overrides,
  });
}

function libraryOf(deck: Deck, table?: TableSize): SimulatedLibrary {
  const reading = readLibrary(deck, table);
  if (reading.kind !== "ready") throw new Error(`gap: ${reading.reason}`);
  return reading.library;
}

describe("readLibrary", () => {
  it("holds one card per copy of the main deck, and nothing from the other zones", () => {
    const library = libraryOf(
      aDeck({
        commander: aSpell({ id: "commander" }),
        cards: [
          forests(10),
          aSpell({ quantity: 5 }),
          aSpell({ id: "side", zone: "sideboard" }),
          aSpell({ id: "maybe", zone: "maybeboard" }),
        ],
      })
    );
    expect(library.cards).toHaveLength(15);
    expect(library.lands).toBe(10);
  });

  it("gives the same cards whatever the order of the deck's rows, so a seed repeats after a reload", () => {
    const rows = [
      forests(9),
      aLand("Tower", "{T}: Add {C}."),
      aLand("Grove", "{T}: Add {G} or {U}."),
      aSpell({ quantity: 6 }),
      // Same mana value as the spells above; only a bracket's keep rule tells them apart.
      aSpell({ id: "ramp", name: "Ramp", category: "ramp" }),
      aSpell({ id: "big", name: "Big", manaCost: "{6}{U}", cmc: 7 }),
    ];
    expect(libraryOf(aDeck({ cards: [...rows].reverse() })).cards).toEqual(
      libraryOf(aDeck({ cards: rows })).cards
    );
  });

  it("reports the colours the spells and the commander ask for, in WUBRG order", () => {
    const library = libraryOf(
      aDeck({
        commander: aSpell({ id: "commander", manaCost: "{U}" }),
        cards: [forests(12), aSpell(), aLand("Cave", "{T}: Add {B}.")],
      })
    );
    expect(library.colours).toEqual(["U", "G"]);
  });

  it("knows which asked-for colours each land makes, a land of the commander's identity included", () => {
    const library = libraryOf(
      aDeck({
        commander: aSpell({
          id: "commander",
          manaCost: "{G}{U}",
          colorIdentity: ["G", "U"],
        }),
        cards: [
          aLand(
            "Command Tower",
            "{T}: Add one mana of any color in your commander's color identity."
          ),
          aLand("Grove", "{T}: Add {G} or {B}."),
          aSpell({ quantity: 10 }),
        ],
      })
    );
    const landColours = library.cards.flatMap((card) =>
      card.kind === "land" ? [card.colours] : []
    );
    expect(landColours).toHaveLength(2);
    expect(landColours).toContainEqual(["U", "G"]);
    expect(landColours).toContainEqual(["G"]);
  });

  it("counts a spell that can be a land as a land, and names it", () => {
    const library = libraryOf(
      aDeck({
        cards: [
          addedRow(FOREST, { quantity: 11 }),
          addedRow(SHATTERSKULL_SMASHING),
        ],
      })
    );
    expect(library.lands).toBe(12);
    expect(library.spellsThatCanBeLands).toEqual([SHATTERSKULL_SMASHING.name]);
  });

  it("names a land whose colours depend on the opponents, and gives it none", () => {
    const library = libraryOf(
      aDeck({
        commander: aSpell({ id: "commander", colorIdentity: ["G"] }),
        cards: [
          forests(1),
          aLand(
            "Exotic Orchard",
            "{T}: Add one mana of any color that a land an opponent controls could produce."
          ),
          aSpell({ quantity: 10 }),
        ],
      })
    );
    expect(library.landsWithoutKnownColour).toEqual(["Exotic Orchard"]);
    expect(library.cards).toContainEqual({ kind: "land", colours: [] });
  });

  it.each([
    { format: "commander", table: "multiplayer", firstMulliganFree: true },
    { format: "brawl", table: "multiplayer", firstMulliganFree: true },
    { format: "modern", table: "two-player", firstMulliganFree: false },
  ] as const)(
    "plays $format at its usual table: $table, first mulligan free $firstMulliganFree",
    ({ format, table, firstMulliganFree }) => {
      const library = libraryOf(
        aDeck({ format, cards: [forests(20), aSpell({ quantity: 4 })] })
      );
      expect(library.table).toBe(table);
      expect(library.firstMulliganFree).toBe(firstMulliganFree);
    }
  );

  it.each([
    // CR 103.5c: free in a multiplayer game, and in any Brawl game.
    { format: "commander", table: "two-player", firstMulliganFree: false },
    { format: "commander", table: "multiplayer", firstMulliganFree: true },
    { format: "brawl", table: "two-player", firstMulliganFree: true },
  ] as const)(
    "plays $format at a $table table when asked to, first mulligan free $firstMulliganFree",
    ({ format, table, firstMulliganFree }) => {
      const library = libraryOf(aDeck({ format, cards: [forests(20)] }), table);
      expect(library).toMatchObject({ table, firstMulliganFree });
    }
  );

  it("knows cheap ramp: a spell filed under Ramp with a mana value of 2 or less", () => {
    const { cards } = libraryOf(
      aDeck({
        cards: [
          forests(20),
          aSpell({ id: "a", name: "A", category: "ramp", cmc: 2 }),
          aSpell({ id: "b", name: "B", category: "ramp", cmc: 3 }),
          aSpell({ id: "c", name: "C", category: "creature", cmc: 1 }),
        ],
      })
    );
    expect(cards.filter((card) => card.kind === "spell")).toEqual([
      { kind: "spell", manaValue: 1, isCheapRamp: false },
      { kind: "spell", manaValue: 2, isCheapRamp: true },
      { kind: "spell", manaValue: 3, isCheapRamp: false },
    ]);
  });

  it("keeps the mana values in the same order whatever is filed under Ramp, so a seed keeps its land figures", () => {
    const manaValues = (category: DeckCard["category"]) =>
      libraryOf(
        aDeck({
          cards: [
            forests(20),
            aSpell({ id: "a", name: "A", cmc: 1, category }),
            aSpell({ id: "b", name: "B", cmc: 1 }),
            aSpell({ id: "c", name: "C", cmc: 2, category }),
            aSpell({ id: "d", name: "D", cmc: 10 }),
          ],
        })
      ).cards.map((card) => (card.kind === "spell" ? card.manaValue : "land"));
    expect(manaValues("ramp")).toEqual(manaValues("creature"));
  });

  it.each([
    { name: "no card", cards: [], reason: "empty-library" },
    { name: "no land", cards: [aSpell({ quantity: 60 })], reason: "no-lands" },
    {
      name: "fewer cards than turn 5 draws",
      cards: [forests(11)],
      reason: "library-too-short",
    },
  ])("says what is missing with $name", ({ cards, reason }) => {
    expect(readLibrary(aDeck({ cards }))).toMatchObject({
      kind: "unknown",
      reason,
    });
  });

  it("needs one card fewer at a two-player table, where turn 1 draws none", () => {
    // CR 103.8a.
    const deck = aDeck({ cards: [forests(11)] });
    expect(readLibrary(deck, "two-player").kind).toBe("ready");
  });

  it("simulates a library of exactly the cards turn 5 draws", () => {
    // CR 103.5 and 103.8c: seven cards, then one draw on each of five turns.
    expect(readLibrary(aDeck({ cards: [forests(12)] })).kind).toBe("ready");
  });
});

describe("isSameLibrary", () => {
  const deck = aDeck({ cards: [forests(20), aSpell({ quantity: 40 })] });

  it("holds for the same cards, however the deck is renamed or its rows ordered", () => {
    const changed = {
      ...deck,
      name: "Renamed",
      cards: [...deck.cards].reverse(),
    };
    expect(isSameLibrary(libraryOf(deck), libraryOf(changed))).toBe(true);
  });

  it("fails once a card changes, or the format's rules", () => {
    const oneMoreLand = aDeck({
      cards: [forests(21), aSpell({ quantity: 39 })],
    });
    const asDuel = aDeck({ ...deck, format: "modern" });
    expect(isSameLibrary(libraryOf(deck), libraryOf(oneMoreLand))).toBe(false);
    expect(isSameLibrary(libraryOf(deck), libraryOf(asDuel))).toBe(false);
  });
});
