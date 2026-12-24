/** The owned share of a deck on the completion page (I-76 requirement 7.4). */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { ownedShareOf } from "./completion-owned-share";

describe("the owned share of a deck (7.4)", () => {
  it("counts the copies owned, never more than the deck plays", () => {
    const deck = aDeck({
      cards: [
        aDeckCard({ id: "a", name: "Sol Ring" }),
        aDeckCard({ id: "b", name: "Relentless Rats", quantity: 5 }),
        aDeckCard({ id: "c", name: "Opt" }),
      ],
    });

    expect(
      ownedShareOf(deck, [
        { cardKey: "sol ring", owned: 3 },
        { cardKey: "relentless rats", owned: 2 },
      ])
    ).toEqual({ owned: 3, total: 7 });
  });

  it("counts the command zone and the main deck only (CR 903.5a, CR 100.4)", () => {
    const deck = aDeck({
      commander: aDeckCard({ id: "a", name: "Thrasios, Triton Hero" }),
      partner: aDeckCard({ id: "b", name: "Tymna the Weaver" }),
      companion: aDeckCard({ id: "c", name: "Lurrus of the Dream-Den" }),
      cards: [
        aDeckCard({ id: "d", name: "Opt" }),
        aDeckCard({ id: "e", name: "Duress", zone: "sideboard" }),
        aDeckCard({ id: "f", name: "Sol Ring", zone: "maybeboard" }),
      ],
    });

    expect(
      ownedShareOf(deck, [
        { cardKey: "thrasios, triton hero", owned: 1 },
        { cardKey: "lurrus of the dream-den", owned: 1 },
        { cardKey: "duress", owned: 1 },
        { cardKey: "sol ring", owned: 1 },
      ])
    ).toEqual({ owned: 1, total: 3 });
  });

  it("counts an owned copy once when the card stands on two rows, one per printing", () => {
    const deck = aDeck({
      cards: [
        aDeckCard({ id: "a", name: "Relentless Rats", quantity: 2 }),
        aDeckCard({ id: "b", name: "Relentless Rats", quantity: 2 }),
      ],
    });

    expect(
      ownedShareOf(deck, [{ cardKey: "relentless rats", owned: 3 }])
    ).toEqual({ owned: 3, total: 4 });
  });

  it("counts every basic land as owned, and no other land", () => {
    const deck = aDeck({
      cards: [
        aDeckCard({
          id: "a",
          name: "Snow-Covered Island",
          typeLine: "Basic Snow Land — Island",
          quantity: 9,
        }),
        aDeckCard({ id: "b", name: "Command Tower", typeLine: "Land" }),
      ],
    });

    expect(ownedShareOf(deck, [])).toEqual({ owned: 9, total: 10 });
  });
});
