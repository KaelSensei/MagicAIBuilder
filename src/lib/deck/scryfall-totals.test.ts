import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import { scryfallTotals } from "./scryfall-totals";

const RING = "00000000-0000-4000-8000-0000000000aa";
const SIGNET = "00000000-0000-4000-8000-0000000000bb";

describe("scryfallTotals", () => {
  it("adds up each currency on its own, by the number of copies", () => {
    const rows = [
      aDeckCard({ id: "ring", scryfallId: RING, quantity: 1 }),
      aDeckCard({ id: "signet", scryfallId: SIGNET, quantity: 3 }),
    ];
    const printings = [
      aScryfallCard({ id: RING, prices: { usd: "1.50", eur: "9.25" } }),
      aScryfallCard({ id: SIGNET, prices: { usd: "0.10", eur: "0.20" } }),
    ];

    expect(scryfallTotals(rows, printings)).toEqual({
      usd: { kind: "priced", subtotal: 1.8 },
      eur: { kind: "priced", subtotal: 9.85 },
    });
  });

  it("counts the copies Scryfall sent no euro amount for, and leaves the dollars whole", () => {
    const rows = [
      aDeckCard({ id: "ring", scryfallId: RING }),
      aDeckCard({ id: "signet", scryfallId: SIGNET, quantity: 2 }),
    ];
    const printings = [
      aScryfallCard({ id: RING, prices: { usd: "1.50", eur: "2.00" } }),
      aScryfallCard({ id: SIGNET, prices: { usd: "0.10", eur: null } }),
    ];

    expect(scryfallTotals(rows, printings)).toEqual({
      usd: { kind: "priced", subtotal: 1.7 },
      eur: { kind: "partial", knownSubtotal: 2, unpricedCopies: 2 },
    });
  });

  it("uses no stored price for a card Scryfall did not return or that names no printing", () => {
    const rows = [
      aDeckCard({ id: "gone", scryfallId: RING, price: 12 }),
      aDeckCard({ id: "nameless", price: 3 }),
    ];

    expect(scryfallTotals(rows, [])).toEqual({
      usd: { kind: "unpriced", unpricedCopies: 2 },
      eur: { kind: "unpriced", unpricedCopies: 2 },
    });
  });

  it("finds a printing whose id the deck keeps in capitals", () => {
    const rows = [aDeckCard({ scryfallId: RING.toUpperCase() })];
    const printings = [
      aScryfallCard({ id: RING, prices: { usd: "1.50", eur: "2.00" } }),
    ];

    expect(scryfallTotals(rows, printings).eur).toEqual({
      kind: "priced",
      subtotal: 2,
    });
  });
});
