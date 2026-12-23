import { describe, expect, it } from "vitest";
import type { DeckWarning } from "./deck-warning";
import { groupDeckWarnings, type DeckWarningGroups } from "./warning-groups";

const ADVISED = { min: 8, max: 12 };
const NAMED = { names: ["Opt"], hasMore: false } as const;

/**
 * Every kind of warning with the group the player finds it in. The groups read the kind, not the
 * words: these cases replace the English sentences the tests matched before I-04 AC-04-07.
 */
const GROUP_CASES: readonly (readonly [
  keyof DeckWarningGroups,
  DeckWarning,
])[] = [
  ["legality", { kind: "bannedCards", names: ["Griselbrand"] }],
  ["legality", { kind: "colorIdentity", names: ["Lightning Bolt"] }],
  ["legality", { kind: "incompleteDeck", count: 90, deckSize: 100 }],
  ["legality", { kind: "companionBanned", format: "brawl" }],
  ["legality", { kind: "companionColors", colors: ["U", "R"] }],
  [
    "legality",
    {
      kind: "companionManaValue",
      max: 2,
      names: ["Sun Titan"],
      hasMore: false,
    },
  ],
  ["legality", { kind: "companionOddManaValue", ...NAMED }],
  ["legality", { kind: "companionEvenManaValue", ...NAMED }],
  ["legality", { kind: "companionLowManaValue", min: 3, ...NAMED }],
  ["legality", { kind: "companionRepeatedSymbol", ...NAMED }],
  ["legality", { kind: "companionCreatureType", ...NAMED }],
  ["legality", { kind: "companionNoSharedType" }],
  ["legality", { kind: "companionFixedDeckSize", extra: 20, deckSize: 100 }],
  ["legality", { kind: "companionTooFewCards", needed: 120, count: 100 }],
  ["legality", { kind: "companionMulticolor", count: 1 }],
  ["legality", { kind: "companionNonlandLimit", max: 1, count: 2 }],
  ["strategy", { kind: "twoCardCombos", count: 1, bracket: 4 }],
  ["strategy", { kind: "gameChangerFloor", count: 4, bracket: 4 }],
  ["strategy", { kind: "gameChangerFloor", count: 7, bracket: 5 }],
  ["strategy", { kind: "lowRamp", count: 4, advised: ADVISED }],
  ["strategy", { kind: "lowDraw", count: 4, advised: ADVISED }],
  ["strategy", { kind: "lowLands", count: 30, advised: { min: 33, max: 38 } }],
  ["advice", { kind: "gameChangers", count: 1, names: ["Rhystic Study"] }],
];

describe("groupDeckWarnings", () => {
  it.each(GROUP_CASES)("files under %s: %o", (group, warning) => {
    const empty: DeckWarningGroups = { legality: [], strategy: [], advice: [] };

    expect(groupDeckWarnings([warning])).toEqual({
      ...empty,
      [group]: [warning],
    });
  });

  it("separates hard legality errors from strategy and optional advice, in the order they came", () => {
    const grouped = groupDeckWarnings(
      GROUP_CASES.map(([, warning]) => warning)
    );

    expect(grouped).toEqual({
      legality: GROUP_CASES.slice(0, 16).map(([, warning]) => warning),
      strategy: GROUP_CASES.slice(16, 22).map(([, warning]) => warning),
      advice: GROUP_CASES.slice(22).map(([, warning]) => warning),
    });
  });

  it("reads a card's name as a name: one that holds a legality word stays an advice", () => {
    const warning: DeckWarning = {
      kind: "gameChangers",
      count: 1,
      names: ["The Banned Combo"],
    };

    expect(groupDeckWarnings([warning]).advice).toEqual([warning]);
  });
});
