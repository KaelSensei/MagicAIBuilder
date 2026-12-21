/**
 * Which basic lands fill a deck's land slots (I-76 requirement 6.2). Pure, with Karsten's real
 * targets and the real land sources: the targets named below are his 99-card column
 * (`mana-base-tables.ts`).
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { BASIC_LAND_FOR } from "./basic-land-names";
import { splitBasicLands } from "./basic-land-split";
import { PIP_COLORS, type PipColor } from "./mana-alignment";
import type { Deck, DeckCard } from "./types";

const basics = (colour: PipColor, quantity: number) =>
  aDeckCard({
    id: BASIC_LAND_FOR[colour],
    name: BASIC_LAND_FOR[colour],
    typeLine: `Basic Land — ${BASIC_LAND_FOR[colour]}`,
    category: "land",
    quantity,
  });

const spell = (manaCost: string, name = manaCost) =>
  aDeckCard({ id: name, name, manaCost, typeLine: "Sorcery" });

/** A commander of these colours whose own cost asks for none. */
const commanderOf = (colorIdentity: readonly PipColor[], manaCost = "{5}") =>
  aDeckCard({
    id: "commander",
    name: "Commander",
    manaCost,
    typeLine: "Legendary Creature",
    colorIdentity: [...colorIdentity],
  });

const deckOf = (
  colours: readonly PipColor[],
  cards: readonly DeckCard[],
  overrides: Partial<Deck> = {}
) =>
  aDeck({ commander: commanderOf(colours), cards: [...cards], ...overrides });

/** The basics given, by name, the ones at zero left out. */
const countsOf = (deck: Deck, landSlots: number) =>
  Object.fromEntries(
    splitBasicLands(deck, landSlots)
      .basics.filter(({ count }) => count > 0)
      .map(({ name, count }) => [name, count])
  );

describe("the basics that fill the land slots", () => {
  it("are all of the one colour of a mono-coloured deck", () => {
    const deck = deckOf(["B"], [spell("{1}{B}{B}"), basics("B", 30)]);

    expect(splitBasicLands(deck, 6)).toEqual({
      split: "bySourceTargets",
      basics: [
        {
          colour: "B",
          name: "Swamp",
          count: 6,
          basis: "target",
          target: 28,
          sources: 30,
          turnOneOnly: false,
        },
      ],
    });
  });

  it("go one at a time to the colour furthest below its target in proportion, ties in WUBRG order", () => {
    const deck = deckOf(
      ["W", "U"],
      // White wants 28 and has 14, blue wants 16 and has 4: white lacks more lands, blue a larger share.
      [spell("{1}{W}{W}"), spell("{3}{U}"), basics("W", 14), basics("U", 4)]
    );

    expect(countsOf(deck, 4)).toEqual({ Island: 4 });
    // Both are now at half their target: white comes first.
    expect(countsOf(deck, 5)).toEqual({ Plains: 1, Island: 4 });
  });

  it("go to the emptiest colours when five colours share three slots", () => {
    const deck = deckOf(PIP_COLORS, [
      ...PIP_COLORS.map((colour) => spell(`{2}{${colour}}`)),
      basics("W", 5),
      basics("U", 5),
      basics("B", 5),
      basics("R", 2),
    ]);

    expect(countsOf(deck, 3)).toEqual({ Mountain: 1, Forest: 2 });
  });

  it("follow the number of spells of each colour once every target is reached", () => {
    const deck = deckOf(
      ["W", "U"],
      [
        spell("{5}{W}", "First"),
        spell("{5}{W}", "Second"),
        spell("{5}{W}", "Third"),
        spell("{5}{U}", "Fourth"),
        basics("W", 14),
        basics("U", 14),
      ]
    );

    expect(countsOf(deck, 4)).toEqual({ Plains: 3, Island: 1 });
  });

  it.each([{ bought: "Plains" }, { bought: "Island" }] as const)(
    "stay as promised once the $bought are in the deck, past the targets too",
    ({ bought }) => {
      const spells = [
        spell("{5}{W}", "First"),
        spell("{5}{W}", "Second"),
        spell("{5}{U}", "Third"),
        basics("W", 20),
        basics("U", 17),
      ];
      const promised = countsOf(deckOf(["W", "U"], spells), 10);
      const count = promised[bought] ?? 0;
      const land = {
        ...basics(bought === "Plains" ? "W" : "U", count),
        id: "new",
      };

      const { [bought]: _, ...rest } = promised;
      expect(count).toBeGreaterThan(0);
      expect(
        countsOf(deckOf(["W", "U"], [...spells, land]), 10 - count)
      ).toEqual(rest);
    }
  );

  it("count the costs and the colours of both partners (CR 702.124c)", () => {
    const deck = deckOf([], [basics("W", 10), basics("B", 10)], {
      commander: commanderOf(["W"], "{1}{W}"),
      partner: { ...commanderOf(["B"], "{1}{B}"), id: "p", name: "Partner" },
    });

    expect(countsOf(deck, 4)).toEqual({ Plains: 2, Swamp: 2 });
  });

  it("are Wastes for a colourless commander", () => {
    expect(splitBasicLands(deckOf([], [spell("{4}")]), 7)).toEqual({
      split: "colourless",
      basics: [{ name: "Wastes", count: 7 }],
    });
  });

  it("are none when no slot is kept for lands", () => {
    const deck = deckOf(["W", "U"], [spell("{1}{W}"), spell("{1}{U}")]);

    expect(countsOf(deck, 0)).toEqual({});
  });
});

describe("the figures behind each colour", () => {
  it("leave the tapped lands out when a one-mana spell sets the target (I-58 3.6)", () => {
    const tapped = aDeckCard({
      id: "falls",
      name: "Thornwood Falls",
      typeLine: "Land",
      oracleText:
        "This land enters tapped.\nWhen this land enters, you gain 1 life.\n{T}: Add {G} or {U}.",
      category: "land",
      quantity: 2,
    });
    const deck = deckOf(["G"], [spell("{G}"), basics("G", 10), tapped]);

    expect(splitBasicLands(deck, 1).basics).toEqual([
      expect.objectContaining({ target: 19, sources: 10, turnOneOnly: true }),
    ]);
  });

  it("name a colour no spell asks for, and give it no basic", () => {
    const deck = deckOf(["W", "U"], [spell("{1}{W}")]);

    expect(splitBasicLands(deck, 3).basics).toEqual([
      expect.objectContaining({ name: "Plains", count: 3, target: 19 }),
      expect.objectContaining({
        name: "Island",
        count: 0,
        basis: "notAsked",
        target: null,
      }),
    ]);
  });

  it("leave out the cards that are only under consideration", () => {
    const considered = { ...spell("{U}{U}{U}"), zone: "maybeboard" as const };
    const deck = deckOf(["W", "U"], [spell("{1}{W}"), considered]);

    expect(countsOf(deck, 3)).toEqual({ Plains: 3 });
  });
});

describe("a colour asked for only by costs with no exact target", () => {
  const blueSpells = Array.from({ length: 5 }, (_, index) =>
    spell("{2}{U}{U}", `Blue ${index}`)
  );

  it.each([
    ["an X spell, X read as 0", "{X}{R}"],
    ["more pips than the table holds", "{R}{R}{R}{R}{R}"],
  ])(
    "gets its share for %s, and the other colours keep their target",
    (_case, cost) => {
      const deck = deckOf(
        ["U", "R"],
        [...blueSpells, spell(cost), basics("U", 18)]
      );
      const { split, basics: given } = splitBasicLands(deck, 18);

      expect(split).toBe("bySourceTargets");
      expect(given).toEqual([
        expect.objectContaining({
          name: "Island",
          basis: "target",
          target: 26,
        }),
        expect.objectContaining({
          name: "Mountain",
          basis: "estimate",
          target: null,
        }),
      ]);
      expect(given[1]?.count).toBeGreaterThan(given[0]?.count ?? 0);
    }
  );

  it("shares a hybrid pip between its two colours when no spell asks for either alone", () => {
    const hybrids = Array.from({ length: 10 }, (_, index) =>
      spell("{1}{U/R}{U/R}", `Hybrid ${index}`)
    );
    const deck = deckOf(["W", "U", "R"], [spell("{2}{W}"), ...hybrids]);

    // White wants 18 sources; blue and red share the 28 a {1}{U}{U} wants.
    expect(countsOf(deck, 23)).toEqual({ Plains: 9, Island: 7, Mountain: 7 });
  });

  it("leaves a hybrid pip to the colour the deck already needs", () => {
    const deck = deckOf(["U", "R"], [...blueSpells, spell("{1}{U/R}{U/R}")]);

    expect(countsOf(deck, 36)).toEqual({ Island: 36 });
  });
});

describe("when only the command zone asks for a colour", () => {
  it("even out the sources of every colour, with no figure", () => {
    const deck = deckOf([], [basics("W", 2)], {
      commander: commanderOf(["W", "U", "B"], "{4}{W}"),
    });

    expect(splitBasicLands(deck, 7)).toEqual({
      split: "evenly",
      basics: [
        { name: "Plains", count: 1 },
        { name: "Island", count: 3 },
        { name: "Swamp", count: 3 },
      ],
    });
  });
});

describe("for a rulebreaker that may run any basic land (CR 903.5e)", () => {
  const angels = Array.from({ length: 5 }, (_, index) =>
    spell("{2}{R}{R}", `Angel ${index}`)
  );
  const namedAfter = (name: string) => ({
    commander: { ...commanderOf(["W", "B"], "{2}{W}{B}"), name },
  });

  it("include the colours its cards ask for outside the identity", () => {
    const deck = deckOf([], angels, namedAfter("Seluma, Light of Aysen"));

    expect(countsOf(deck, 37).Mountain).toBeGreaterThan(9);
  });

  it("stay in the identity for any other commander with the same cards", () => {
    const deck = deckOf([], angels, namedAfter("Vona, Butcher of Magan"));

    expect(countsOf(deck, 37)).not.toHaveProperty("Mountain");
  });
});

/** Every set of colours, the empty one included. */
const IDENTITIES = PIP_COLORS.reduce<readonly (readonly PipColor[])[]>(
  (sets, colour) => [...sets, ...sets.map((set) => [...set, colour])],
  [[]]
);

describe.each(
  IDENTITIES.map((identity) => ({
    name: identity.join("") || "none",
    identity,
  }))
)("for the colour identity $name", ({ identity }) => {
  // Spells of all five colours, so a colour outside the identity always pulls.
  const cards = [
    spell("{W}{W}"),
    spell("{3}{U}"),
    spell("{B}{B}{B}"),
    spell("{R}"),
    spell("{2}{G}{G}"),
    basics("W", 12),
    basics("R", 19),
  ];

  it.each([0, 1, 3, 8, 38, 99])(
    "%i slots get as many basics, all in the identity (CR 903.5d), whatever the row order",
    (landSlots) => {
      const deck = deckOf(identity, cards);
      const answer = splitBasicLands(deck, landSlots);
      const allowed =
        identity.length === 0
          ? ["Wastes"]
          : identity.map((colour) => BASIC_LAND_FOR[colour]);

      expect(answer.basics.reduce((total, { count }) => total + count, 0)).toBe(
        landSlots
      );
      expect(answer.basics.map(({ name }) => name)).toEqual(allowed);
      expect(
        splitBasicLands({ ...deck, cards: cards.toReversed() }, landSlots)
      ).toEqual(answer);
    }
  );
});
