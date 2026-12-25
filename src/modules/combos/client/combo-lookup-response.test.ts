/**
 * What the browser accepts as an answer of `POST /api/combos`: a list of
 * whole combos, or an error, never a list with a part missing.
 */
import { describe, expect, it } from "vitest";
import { readComboLookupResponse } from "@/modules/combos/client/combo-lookup-response";
import type { Combo } from "@/modules/combos/domain/combo";

const HULLBREAKER: Combo = {
  id: "513-5034--46",
  cards: ["Hullbreaker Horror", "Sol Ring"],
  effects: ["Infinite colorless mana"],
  description: "Cast Sol Ring, return it to hand.",
  isInfinite: true,
  prerequisites: {
    otherPieces: ["Permanent Castable for {C}"],
    conditions: [],
    manaNeeded: "{1}",
  },
  startZones: { "Sol Ring": ["battlefield", "hand"] },
  standaloneResults: ["Infinite colorless mana"],
  manaValueNeeded: 0,
  bracketTag: null,
};

describe("readComboLookupResponse", () => {
  it("reads whole combos in the order they were sent", () => {
    const second: Combo = { ...HULLBREAKER, id: "2", bracketTag: "spicy" };

    expect(readComboLookupResponse({ combos: [HULLBREAKER, second] })).toEqual([
      HULLBREAKER,
      second,
    ]);
  });

  it.each<readonly [label: string, answer: unknown]>([
    ["no list", {}],
    ...Object.keys(HULLBREAKER).map((field): [string, unknown] => [
      `a combo without ${field}`,
      { combos: [{ ...HULLBREAKER, [field]: undefined }] },
    ]),
    ...Object.keys(HULLBREAKER.prerequisites).map(
      (field): [string, unknown] => [
        `prerequisites without ${field}`,
        {
          combos: [
            {
              ...HULLBREAKER,
              prerequisites: {
                ...HULLBREAKER.prerequisites,
                [field]: undefined,
              },
            },
          ],
        },
      ]
    ),
    [
      "a zone Magic does not have",
      {
        combos: [{ ...HULLBREAKER, startZones: { "Sol Ring": ["pocket"] } }],
      },
    ],
    [
      "a negative mana value",
      { combos: [{ ...HULLBREAKER, manaValueNeeded: -1 }] },
    ],
    [
      "a bracket tag Spellbook does not have",
      { combos: [{ ...HULLBREAKER, bracketTag: "mild" }] },
    ],
  ])("refuses %s", (_label, answer) => {
    expect(() => readComboLookupResponse(answer)).toThrow(
      "Combo lookup sent an unexpected response"
    );
  });
});
