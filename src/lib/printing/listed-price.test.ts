/** Which price the printing selector shows, by finish (I-57 slice 12). */
import { expect, it } from "vitest";
import { listedPriceOf } from "./listed-price";

it.each([
  [
    "the ordinary price before the others",
    { usd: "1.20", usd_foil: "0.50", usd_etched: "0.40" },
    { finish: "nonfoil", usd: 1.2 },
  ],
  [
    "a foil price, named as one",
    { usd: null, usd_foil: "12.50", usd_etched: "8.00" },
    { finish: "foil", usd: 12.5 },
  ],
  [
    "an etched price, named as one",
    { usd: null, usd_foil: null, usd_etched: "8.00" },
    { finish: "etched", usd: 8 },
  ],
  [
    "a price of zero Scryfall sent",
    { usd: "0.00" },
    { finish: "nonfoil", usd: 0 },
  ],
  ["nothing for euros alone", { usd: null, eur: "3.00" }, null],
  ["nothing for a text that is not a price", { usd: "N/A" }, null],
  ["nothing without prices", undefined, null],
] as const)("gives %s", (_, prices, expected) => {
  expect(listedPriceOf({ prices })).toEqual(expected);
});
