/** The price a wanted item shows (I-56 slice 1): that of the finish wanted, or none. */
import { describe, expect, it } from "vitest";
import { priceOfFinish, type PricesByFinish } from "./printing-facts";
import type { WantedFinish } from "./wanted-item";

const ALL: PricesByFinish = { nonfoil: 1.5, foil: 4, etched: 6 };
const NONE: PricesByFinish = { nonfoil: null, foil: null, etched: null };

describe("the price of a wanted finish", () => {
  it.each([
    ["any", ALL, { finish: "nonfoil", usd: 1.5 }],
    ["any", { ...ALL, nonfoil: null }, { finish: "foil", usd: 4 }],
    ["any", { ...NONE, etched: 6 }, { finish: "etched", usd: 6 }],
    ["foil", ALL, { finish: "foil", usd: 4 }],
    ["etched", ALL, { finish: "etched", usd: 6 }],
  ] satisfies [WantedFinish, PricesByFinish, unknown][])(
    "for %s of %j is %j",
    (wanted, prices, price) => {
      expect(priceOfFinish(prices, wanted)).toEqual(price);
    }
  );

  it("is none rather than zero, or another finish's price", () => {
    expect(priceOfFinish(NONE, "any")).toBeNull();
    expect(priceOfFinish({ ...ALL, foil: null }, "foil")).toBeNull();
  });
});
