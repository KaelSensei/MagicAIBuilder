import { describe, expect, it } from "vitest";
import {
  boxOf,
  countsAfterAdding,
  countsAfterTakingBack,
  countsOf,
  holdsBox,
} from "./box-copies";

const SOL_RING = "sol-ring";
const ISLAND = "island";

/** A box of one Sol Ring and ten Islands, the Islands on two lines. */
const BOX = boxOf([
  { scryfallId: SOL_RING, quantity: 1 },
  { scryfallId: ISLAND, quantity: 4 },
  { scryfallId: ISLAND, quantity: 6 },
]);

const row = (scryfallId: string, quantity: number, foil = false) => ({
  scryfallId,
  quantity,
  foil,
});

describe("the box", () => {
  it("counts a printing written on two lines once, with the copies of both", () => {
    expect([...BOX]).toEqual([
      [SOL_RING, 1],
      [ISLAND, 10],
    ]);
  });
});

describe("countsOf", () => {
  it("keeps the non-foil copies of the box's printings only", () => {
    const owned = [row(SOL_RING, 2), row(ISLAND, 5, true), row("opt", 3)];

    expect([...countsOf(BOX, owned)]).toEqual([[SOL_RING, 2]]);
  });
});

describe("holdsBox", () => {
  it("is true with every copy, foil and non-foil together", () => {
    const owned = [
      row(SOL_RING, 1, true),
      row(ISLAND, 7),
      row(ISLAND, 3, true),
    ];

    expect(holdsBox(BOX, owned)).toBe(true);
  });

  it("is false when one copy is missing", () => {
    expect(holdsBox(BOX, [row(SOL_RING, 4), row(ISLAND, 9)])).toBe(false);
  });
});

describe("countsAfterAdding", () => {
  it("puts the box on top of the copies held before", () => {
    expect([...countsAfterAdding(BOX, new Map([[SOL_RING, 2]]))]).toEqual([
      [SOL_RING, 3],
      [ISLAND, 10],
    ]);
  });
});

describe("countsAfterTakingBack", () => {
  const islandsAfter = (before: number, now: number) =>
    countsAfterTakingBack(
      BOX,
      new Map([[ISLAND, before]]),
      new Map([[ISLAND, now]])
    ).get(ISLAND);

  it.each([
    ["nothing changed since", { before: 3, now: 13, after: 3 }],
    ["the player owned none", { before: 0, now: 10, after: 0 }],
    ["the player added two more since", { before: 3, now: 15, after: 5 }],
    ["the player removed four since", { before: 3, now: 9, after: 3 }],
    ["the player went below what they had", { before: 3, now: 2, after: 2 }],
    ["the player removed them all", { before: 3, now: 0, after: 0 }],
  ])("when %s, leaves the right copies", (_case, { before, now, after }) => {
    expect(islandsAfter(before, now)).toBe(after);
  });
});
