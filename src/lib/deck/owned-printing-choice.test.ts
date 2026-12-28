/** Which owned printing takes the place of the one a card came with (I-57 requirement 2.4). */
import { describe, expect, it } from "vitest";
import { chooseOwnedPrinting, type OwnedRow } from "./owned-printing-choice";

const SOL_RING = { id: "ring-c21", name: "Sol Ring" };

/** Copies of Sol Ring in the collection. */
const owned = (scryfallId: string, quantity = 1): OwnedRow => ({
  name: "Sol Ring",
  scryfallId,
  quantity,
});

describe("chooseOwnedPrinting", () => {
  it.each([
    ["nothing owned", [], { otherId: null, isOwned: false }],
    [
      "the given printing owned",
      [owned("ring-c21")],
      { otherId: null, isOwned: true },
    ],
    [
      "two other printings owned: the first",
      [owned("ring-lea"), owned("ring-one")],
      { otherId: "ring-lea", isOwned: false },
    ],
    [
      "the given printing and another owned",
      [owned("ring-c21"), owned("ring-lea")],
      { otherId: "ring-lea", isOwned: true },
    ],
    [
      "no copy left of a printing",
      [owned("ring-lea", 0), owned("ring-c21", 0)],
      { otherId: null, isOwned: false },
    ],
    [
      "another card owned",
      [{ ...owned("signet"), name: "Arcane Signet" }],
      { otherId: null, isOwned: false },
    ],
  ])("with %s", (_what, rows, expected) => {
    expect(chooseOwnedPrinting(SOL_RING, rows)).toEqual(expected);
  });
});
