/**
 * The commander filter of the library (I-01, the library filter line of
 * 2026-11-20), as pure rules over listed decks.
 */
import { describe, expect, it } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import {
  isLedByAny,
  libraryCommanders,
  narrowCommanders,
  withCommanderToggled,
} from "./library-commanders";

/** A deck led by those commanders, the second one as the partner. */
function deckLedBy(commander: string | null, partner?: string): Deck {
  return aDeck({
    commander: commander === null ? null : aDeckCard({ name: commander }),
    partner: partner === undefined ? null : aDeckCard({ name: partner }),
  });
}

describe("the commanders the library offers", () => {
  it("lists each commander once, by name, with its number of decks", () => {
    const decks = [
      deckLedBy("Krenko, Mob Boss"),
      deckLedBy("Brago, King Eternal"),
      deckLedBy("Krenko, Mob Boss"),
    ];

    expect(libraryCommanders(decks, [])).toEqual([
      { commander: "Brago, King Eternal", deckCount: 1 },
      { commander: "Krenko, Mob Boss", deckCount: 2 },
    ]);
  });

  // CR 702.124c: both cards of a pair are the deck's commanders.
  it("counts a deck with a partner under both of its commanders", () => {
    const decks = [
      deckLedBy("Tymna the Weaver", "Thrasios, Triton Hero"),
      deckLedBy("Thrasios, Triton Hero"),
    ];

    expect(libraryCommanders(decks, [])).toEqual([
      { commander: "Thrasios, Triton Hero", deckCount: 2 },
      { commander: "Tymna the Weaver", deckCount: 1 },
    ]);
  });

  it("offers the decks without a commander first", () => {
    const decks = [deckLedBy("Atraxa, Praetors' Voice"), deckLedBy(null)];

    expect(libraryCommanders(decks, [])).toEqual([
      { commander: null, deckCount: 1 },
      { commander: "Atraxa, Praetors' Voice", deckCount: 1 },
    ]);
  });

  it.each([
    [["Krenko", null, "Atraxa", "Brago"]],
    [[null, "Krenko", "Brago", "Atraxa"]],
    [["Brago", "Atraxa", "Krenko", null]],
  ])("puts them first and the names in order, from %j", (listed) => {
    expect(
      libraryCommanders(listed.map((name) => deckLedBy(name)), []).map(
        ({ commander }) => commander
      )
    ).toEqual([null, "Atraxa", "Brago", "Krenko"]);
  });

  // Its last deck was deleted while the filter was on: without its button,
  // the player could not take the filter off.
  it("keeps offering a chosen commander that no deck has any more", () => {
    expect(
      libraryCommanders(
        [deckLedBy("Brago, King Eternal")],
        ["Krenko, Mob Boss"]
      )
    ).toEqual([
      { commander: "Brago, King Eternal", deckCount: 1 },
      { commander: "Krenko, Mob Boss", deckCount: 0 },
    ]);
  });
});

describe("finding a commander by typing", () => {
  const OFFERED = [
    { commander: null, deckCount: 3 },
    { commander: "Brago, King Eternal", deckCount: 1 },
    { commander: "Lim-Dûl the Necromancer", deckCount: 1 },
  ];

  it.each([
    { typed: "  KING ", found: [null, "Brago, King Eternal"] },
    { typed: "lim-dul", found: [null, "Lim-Dûl the Necromancer"] },
    { typed: "dûl", found: [null, "Lim-Dûl the Necromancer"] },
    { typed: " ", found: OFFERED.map((offered) => offered.commander) },
  ])(
    "reads “$typed” without case, accents or outer spaces, and keeps the decks without a commander",
    ({ typed, found }) => {
      expect(
        narrowCommanders(OFFERED, typed, []).map(({ commander }) => commander)
      ).toEqual(found);
    }
  );

  it("keeps a chosen commander on screen, whatever is typed", () => {
    expect(narrowCommanders(OFFERED, "lim", ["Brago, King Eternal"])).toEqual(
      OFFERED
    );
  });
});

describe("the decks a commander filter keeps", () => {
  it.each([
    { chosen: [], kept: true, why: "no commander is chosen" },
    { chosen: ["Tymna the Weaver"], kept: true, why: "its commander is" },
    { chosen: ["Kraum, Ludevic's Opus"], kept: true, why: "its partner is" },
    {
      chosen: ["Krenko, Mob Boss", "Tymna the Weaver"],
      kept: true,
      why: "any of its commanders is",
    },
    { chosen: ["Tymna"], kept: false, why: "only a part of a name is" },
    { chosen: [null], kept: false, why: "decks without one are" },
  ])("answers $kept for a pair when $why", ({ chosen, kept }) => {
    const pair = deckLedBy("Tymna the Weaver", "Kraum, Ludevic's Opus");

    expect(isLedByAny(pair, chosen)).toBe(kept);
  });

  it("finds the decks without a commander", () => {
    expect(isLedByAny(deckLedBy(null), [null])).toBe(true);
    expect(isLedByAny(deckLedBy(null), ["Krenko, Mob Boss"])).toBe(false);
  });
});

describe("pressing a commander", () => {
  it("adds it to the chosen ones, and a second press takes it out", () => {
    expect(withCommanderToggled(["Brago"], null)).toEqual(["Brago", null]);
    expect(withCommanderToggled(["Brago", null], "Brago")).toEqual([null]);
  });
});
