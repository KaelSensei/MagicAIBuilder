/**
 * The landing's sample deck, held to what the page says about it: a legal
 * Commander deck, and a curve counted from the list beside it.
 *
 * Solitary: pure data and functions.
 */
import { describe, expect, it } from "vitest";
import {
  groupCount,
  manaValueOf,
  SAMPLE_COMMANDER,
  SAMPLE_DECK,
  sampleCurve,
  type SampleDeckGroup,
} from "./sample-deck";

/** The only names a Commander deck may repeat (CR 903.5b). */
const BASIC_LANDS: ReadonlySet<string> = new Set([
  "Plains",
  "Island",
  "Swamp",
  "Mountain",
  "Forest",
]);

const CARDS = SAMPLE_DECK.flatMap(({ cards }) => cards);

describe("the sample deck", () => {
  // CR 903.5a: exactly 100 cards, the commander included.
  it("holds ninety-nine cards beside the commander", () => {
    const total = SAMPLE_DECK.reduce(
      (sum, group) => sum + groupCount(group),
      0
    );

    expect(total).toBe(99);
  });

  // CR 903.5b: other than basic lands, each card has a different name.
  it("repeats no card but a basic land, the commander included", () => {
    const repeated = CARDS.filter(({ quantity }) => quantity > 1);
    const names = [SAMPLE_COMMANDER.name, ...CARDS.map(({ name }) => name)];

    expect(repeated.map(({ name }) => name)).not.toHaveLength(0);
    expect(repeated.every(({ name }) => BASIC_LANDS.has(name))).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });

  // CR 903.5c: a card's colours stay within the commander's colour identity.
  it("pays only for the commander's colours", () => {
    const identity: ReadonlySet<string> = new Set(SAMPLE_COMMANDER.colors);
    const colours = CARDS.flatMap(({ manaCost }) =>
      manaCost.split(/[{}]/).filter((symbol) => /^[WUBRG]$/.test(symbol))
    );

    expect(colours).not.toHaveLength(0);
    expect(colours.filter((colour) => !identity.has(colour))).toEqual([]);
  });

  it("gives a cost to every card but the lands", () => {
    const withoutCost = SAMPLE_DECK.filter(({ cards }) =>
      cards.some(({ manaCost }) => manaCost === "")
    );

    expect(withoutCost.map(({ key }) => key)).toEqual(["lands"]);
  });

  it("lists each group cheapest first", () => {
    for (const { key, cards } of SAMPLE_DECK) {
      const values = cards.map(({ manaCost }) => manaValueOf(manaCost));

      expect(values, key).toEqual(values.toSorted((a, b) => a - b));
    }
  });
});

describe("manaValueOf", () => {
  // CR 202.3: the mana value is the total amount of mana in the cost.
  it.each([
    ["{2}", 2],
    ["{W}{W}", 2],
    ["{3}{B}{B}", 5],
    ["{10}", 10],
    ["", 0],
  ])("reads the cost %s as %i", (manaCost, manaValue) => {
    expect(manaValueOf(manaCost)).toBe(manaValue);
  });
});

describe("sampleCurve", () => {
  it("counts every nonland card once, copies included", () => {
    const spells = SAMPLE_DECK.filter(({ key }) => key !== "lands").reduce(
      (sum, group) => sum + groupCount(group),
      0
    );

    expect(sampleCurve().reduce((sum, { count }) => sum + count, 0)).toBe(
      spells
    );
  });

  it("keeps a step at 0 for a mana value no card has, and leaves the lands out", () => {
    const deck: readonly SampleDeckGroup[] = [
      {
        key: "creatures",
        cards: [
          { name: "Llanowar Elves", manaCost: "{G}", quantity: 2 },
          { name: "Solemn Simulacrum", manaCost: "{4}", quantity: 1 },
        ],
      },
      {
        key: "lands",
        cards: [{ name: "Forest", manaCost: "", quantity: 5 }],
      },
    ];

    expect(sampleCurve(deck)).toEqual([
      { manaValue: 1, count: 2 },
      { manaValue: 2, count: 0 },
      { manaValue: 3, count: 0 },
      { manaValue: 4, count: 1 },
    ]);
  });
});
