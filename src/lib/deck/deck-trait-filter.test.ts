/**
 * The library's colour identity and bracket filter (I-01, the library filter
 * line of 2026-11-20), as pure rules over listed decks.
 */
import { describe, expect, it } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import {
  filterDecksByTraits,
  NO_TRAIT_FILTER,
  traitConditionCount,
  withBracketToggled,
  withColorlessToggled,
  withColorToggled,
} from "./deck-trait-filter";

/** A deck named after its commander's colour identity. */
function deckOf(name: string, ...identity: readonly string[]): Deck {
  return aDeck({
    id: name,
    name,
    commander: aDeckCard({ colorIdentity: [...identity] }),
  });
}

const MONO_BLUE = deckOf("mono-blue", "U");
const AZORIUS = deckOf("azorius", "W", "U");
const ESPER = deckOf("esper", "W", "U", "B");
const MONO_RED = deckOf("mono-red", "R");
const COLORLESS = deckOf("colorless");

const LIBRARY = [MONO_BLUE, AZORIUS, ESPER, MONO_RED, COLORLESS];

/** The names of the decks a colour identity filter keeps. */
function keptBy(
  colorIdentity: NonNullable<
    Parameters<typeof filterDecksByTraits>[1]["colorIdentity"]
  >,
  decks: readonly Deck[] = LIBRARY
): readonly string[] {
  return filterDecksByTraits(decks, { ...NO_TRAIT_FILTER, colorIdentity }).map(
    (deck) => deck.name
  );
}

describe("the colour identity filter of the library", () => {
  it("keeps the decks whose identity is exactly the chosen colours", () => {
    expect(keptBy({ match: "exactly", colors: ["W", "U"] })).toEqual([
      "azorius",
    ]);
  });

  // CR 903.4: a colourless commander has no colour in its identity, so its
  // deck fits within any colours.
  it("keeps the decks whose identity holds no colour beyond the chosen ones", () => {
    expect(keptBy({ match: "within", colors: ["W", "U"] })).toEqual([
      "mono-blue",
      "azorius",
      "colorless",
    ]);
  });

  it("keeps the decks whose identity holds every chosen colour, whatever else it holds", () => {
    expect(keptBy({ match: "including", colors: ["W", "U"] })).toEqual([
      "azorius",
      "esper",
    ]);
  });

  // CR 702.124c: with two commanders, the identity is both cards' together.
  it("reads the identity of a pair from both commanders", () => {
    const pair = aDeck({
      name: "pair",
      commander: aDeckCard({ colorIdentity: ["W"] }),
      partner: aDeckCard({ colorIdentity: ["U"] }),
    });

    expect(keptBy({ match: "exactly", colors: ["W", "U"] }, [pair])).toEqual([
      "pair",
    ]);
  });

  // A deck's identity is its commander's (CR 903.4), so a deck without one has
  // none to compare: it is not a colourless deck.
  it("leaves out a deck that has no commander yet, colourless search included", () => {
    const unled = aDeck({ name: "unled", commander: null });

    expect(
      keptBy({ match: "exactly", colors: [] }, [unled, COLORLESS])
    ).toEqual(["colorless"]);
  });
});

describe("the bracket filter of the library", () => {
  it("keeps the decks in any of the chosen brackets", () => {
    const decks = [
      aDeck({ name: "two", targetBracket: 2 }),
      aDeck({ name: "three", targetBracket: 3 }),
      aDeck({ name: "four", targetBracket: 4 }),
    ];

    const kept = filterDecksByTraits(decks, {
      ...NO_TRAIT_FILTER,
      brackets: [2, 4],
    });

    expect(kept.map((deck) => deck.name)).toEqual(["two", "four"]);
  });

  it("reads the bracket the owner set by hand before the target, as the deck's card does", () => {
    const overridden = aDeck({
      name: "overridden",
      targetBracket: 2,
      manualBracket: 4,
    });

    const keptIn = (bracket: 2 | 4) =>
      filterDecksByTraits([overridden], {
        ...NO_TRAIT_FILTER,
        brackets: [bracket],
      });

    expect(keptIn(4)).toEqual([overridden]);
    expect(keptIn(2)).toEqual([]);
  });

  it("keeps no deck whose format has no brackets, whatever target it is stored with", () => {
    const modern = aDeck({ format: "modern", targetBracket: 3 });

    expect(
      filterDecksByTraits([modern], { ...NO_TRAIT_FILTER, brackets: [3] })
    ).toEqual([]);
    expect(filterDecksByTraits([modern], NO_TRAIT_FILTER)).toEqual([modern]);
  });
});

describe("choosing the colours of the library's filter", () => {
  it("starts an exact search on the first colour, as the public deck search does", () => {
    expect(withColorToggled(null, "U")).toEqual({
      match: "exactly",
      colors: ["U"],
    });
  });

  it("adds a colour in WUBRG order and keeps the way colours are compared", () => {
    expect(
      withColorToggled({ match: "including", colors: ["U", "R"] }, "W")
    ).toEqual({ match: "including", colors: ["W", "U", "R"] });
  });

  it("takes a chosen colour back out", () => {
    expect(
      withColorToggled({ match: "within", colors: ["W", "U"] }, "W")
    ).toEqual({ match: "within", colors: ["U"] });
  });

  // An empty list of colours means colourless, so taking the last colour out
  // must lift the filter instead of asking for colourless decks.
  it("lifts the filter when the last colour is taken out", () => {
    expect(
      withColorToggled({ match: "exactly", colors: ["G"] }, "G")
    ).toBeNull();
  });

  it("replaces the chosen colours when the player asks for colourless decks", () => {
    expect(withColorlessToggled({ match: "including", colors: ["W"] })).toEqual(
      { match: "exactly", colors: [] }
    );
  });

  it("asks for colourless decks on a first press", () => {
    expect(withColorlessToggled(null)).toEqual({ match: "exactly", colors: [] });
  });

  it("lifts the filter on a second press on colourless", () => {
    expect(withColorlessToggled({ match: "exactly", colors: [] })).toBeNull();
  });
});

describe("choosing the brackets of the library's filter", () => {
  it("adds the bracket pressed to those chosen", () => {
    expect(withBracketToggled([2], 4)).toEqual([2, 4]);
  });

  it("takes out the bracket pressed again, and no other", () => {
    expect(withBracketToggled([2, 3, 4], 3)).toEqual([2, 4]);
  });
});

describe("the count of conditions on the Filter button", () => {
  it.each([
    { condition: "commanders", filter: { commanders: ["Krenko", null] } },
    {
      condition: "colours",
      filter: { colorIdentity: { match: "within", colors: ["W", "U"] } },
    },
    { condition: "brackets", filter: { brackets: [2, 3] } },
    { condition: "a last edit", filter: { edited: "last7Days" } },
  ] as const)("counts $condition as one", ({ filter }) => {
    expect(traitConditionCount({ ...NO_TRAIT_FILTER, ...filter })).toBe(1);
  });

  it("is nothing without a filter", () => {
    expect(traitConditionCount(NO_TRAIT_FILTER)).toBe(0);
  });
});

describe("the commander and last-edit filters of the library", () => {
  const NOW = new Date("2026-12-23T22:00:00.000Z");
  const led = (name: string, commander: string, updatedAt: string) =>
    aDeck({
      name,
      commander: aDeckCard({ name: commander }),
      updatedAt: new Date(updatedAt),
    });
  const DECKS = [
    led("goblins", "Krenko, Mob Boss", "2026-12-22T00:00:00.000Z"),
    led("old goblins", "Krenko, Mob Boss", "2026-01-01T00:00:00.000Z"),
    led("blink", "Brago, King Eternal", "2026-12-21T00:00:00.000Z"),
  ];

  it("keeps the decks that pass both", () => {
    const kept = filterDecksByTraits(
      DECKS,
      {
        ...NO_TRAIT_FILTER,
        commanders: ["Krenko, Mob Boss"],
        edited: "last7Days",
      },
      NOW
    );

    expect(kept.map((deck) => deck.name)).toEqual(["goblins"]);
  });

  it("counts the commanders as one condition and the last edit as another", () => {
    expect(traitConditionCount(NO_TRAIT_FILTER)).toBe(0);
    expect(
      traitConditionCount({
        ...NO_TRAIT_FILTER,
        commanders: ["Krenko, Mob Boss", null],
        edited: "over6Months",
      })
    ).toBe(2);
  });
});
