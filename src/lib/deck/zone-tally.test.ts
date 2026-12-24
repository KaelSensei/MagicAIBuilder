/**
 * How many copies of each zone the in-deck filter keeps (I-37 slice 6).
 *
 * Solitary: a pure count.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { tallyZones } from "./zone-tally";

const COMMANDER = aDeckCard({ id: "ezuri", name: "Ezuri", quantity: 1 });
const PARTNER = aDeckCard({ id: "tana", name: "Tana", quantity: 1 });
const CARDS = [
  aDeckCard({ id: "forest", name: "Forest", quantity: 8 }),
  aDeckCard({ id: "elves", name: "Elves" }),
  aDeckCard({ id: "side", name: "Forest", quantity: 2, zone: "sideboard" }),
  aDeckCard({ id: "side-elves", name: "Elves", zone: "sideboard" }),
  aDeckCard({ id: "maybe", name: "Tana", quantity: 3, zone: "maybeboard" }),
];

describe("tallyZones", () => {
  it("counts the copies of each zone, and those a filter keeps", () => {
    const tally = tallyZones(CARDS, [], (card) => card.name === "Forest");

    expect(tally).toEqual({
      main: { shown: 8, total: 9 },
      sideboard: { shown: 2, total: 3 },
      maybeboard: { shown: 0, total: 3 },
    });
  });

  it("counts the command zone with the main deck, and in no other zone", () => {
    const tally = tallyZones(
      CARDS,
      [COMMANDER, PARTNER],
      (card) => card.name === "Tana"
    );

    expect(tally).toEqual({
      main: { shown: 1, total: 11 },
      sideboard: { shown: 0, total: 3 },
      maybeboard: { shown: 3, total: 3 },
    });
  });

  it("counts zones that hold nothing", () => {
    const none = { shown: 0, total: 0 };

    expect(tallyZones([], [], () => true)).toEqual({
      main: none,
      sideboard: none,
      maybeboard: none,
    });
  });
});
