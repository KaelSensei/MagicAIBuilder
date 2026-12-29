/** The player's limit per card, checked against the printing each card gets (I-57 slice 7). */
import { describe, expect, it } from "vitest";
import { budgetStandingOf, checkCardBudget } from "./card-budget";

describe("budgetStandingOf", () => {
  it.each([
    [4.99, "within"],
    [5, "within"],
    [5.01, "over"],
    [0, "within"],
    [null, "unknown"],
  ] as const)("reads a price of %s under a limit of $5 as %s", (price, is) => {
    expect(budgetStandingOf(price, 5)).toBe(is);
  });
});

describe("checkCardBudget", () => {
  const card = (name: string, price: number | null) => ({ name, price });

  it("names the cards over the limit, the most expensive first", () => {
    const rows = [card("Ring", 6), card("Signet", 5), card("Crypt", 90)];

    expect(checkCardBudget(rows, 5)).toEqual({
      maxPerCard: 5,
      over: [card("Crypt", 90), card("Ring", 6)],
      unpriced: [],
    });
  });

  it("names a card without a price apart, never as a free one", () => {
    const rows = [card("Promo", null), card("Signet", 1), card("Test", null)];

    expect(checkCardBudget(rows, 5)).toEqual({
      maxPerCard: 5,
      over: [],
      unpriced: ["Promo", "Test"],
    });
  });

  it("names both at once", () => {
    const rows = [card("Promo", null), card("Ring", 6)];

    expect(checkCardBudget(rows, 5)).toEqual({
      maxPerCard: 5,
      over: [card("Ring", 6)],
      unpriced: ["Promo"],
    });
  });

  it("has nothing to say when every card is within the limit", () => {
    expect(checkCardBudget([card("Signet", 5)], 5)).toBeNull();
  });

  it("checks nothing without a limit", () => {
    const rows = [card("Crypt", 90), card("Promo", null)];

    expect(checkCardBudget(rows, null)).toBeNull();
  });
});
