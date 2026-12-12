import { describe, expect, it } from "vitest";
import { buildSuggestionImpact } from "./suggestion-impact";

describe("buildSuggestionImpact", () => {
  it("projects card count, average mana value and known price after selected changes", () => {
    const impact = buildSuggestionImpact(
      [
        { name: "Island", quantity: 2, manaValue: 0, priceUsd: 0.25 },
        { name: "Expensive Spell", quantity: 1, manaValue: 6, priceUsd: 4 },
      ],
      [
        {
          name: "Arcane Signet",
          manaValue: 2,
          priceUsd: 1.5,
          colorCompatible: true,
          commanderLegal: true,
          verified: true,
        },
      ],
      ["Expensive Spell"]
    );

    expect(impact).toEqual({
      before: {
        cards: 3,
        averageManaValue: 2,
        price: { kind: "priced", subtotal: 4.5 },
      },
      after: {
        cards: 3,
        averageManaValue: 0.67,
        price: { kind: "priced", subtotal: 2 },
      },
      unverifiedAdditions: 0,
      incompatibleAdditions: [],
      illegalAdditions: [],
    });
  });

  it("characterization: a cut takes every copy of its row once, and a name the deck does not hold changes nothing", () => {
    const impact = buildSuggestionImpact(
      [
        { name: "Island", quantity: 2, manaValue: 0, priceUsd: 0.25 },
        {
          name: "Persistent Petitioners",
          quantity: 3,
          manaValue: 2,
          priceUsd: 1,
        },
      ],
      [],
      ["Persistent Petitioners", "Persistent Petitioners", "Sol Ring"]
    );

    expect(impact.before).toEqual({
      cards: 5,
      averageManaValue: 1.2,
      price: { kind: "priced", subtotal: 3.5 },
    });
    expect(impact.after).toEqual({
      cards: 2,
      averageManaValue: 0,
      price: { kind: "priced", subtotal: 0.5 },
    });
  });

  it("keeps unknown evidence out of numeric projections and reports its limits", () => {
    const impact = buildSuggestionImpact(
      [{ name: "Island", quantity: 1, manaValue: 0, priceUsd: null }],
      [
        {
          name: "Unknown Card",
          manaValue: null,
          priceUsd: null,
          colorCompatible: null,
          commanderLegal: null,
          verified: false,
        },
        {
          name: "Off-color Card",
          manaValue: 3,
          priceUsd: 2,
          colorCompatible: false,
          commanderLegal: false,
          verified: true,
        },
      ],
      []
    );

    expect(impact.unverifiedAdditions).toBe(1);
    expect(impact.incompatibleAdditions).toEqual(["Off-color Card"]);
    expect(impact.illegalAdditions).toEqual(["Off-color Card"]);
    expect(impact.after.cards).toBe(3);
    expect(impact.after.averageManaValue).toBe(1.5);
    expect(impact.before.price).toEqual({
      kind: "unpriced",
      unpricedCopies: 1,
    });
    expect(impact.after.price).toEqual({
      kind: "partial",
      knownSubtotal: 2,
      unpricedCopies: 2,
    });
  });
});
