/**
 * I-08, AC-08-05 and AC-08-108: the deck comparison's Estimated price never
 * shows a zero in place of an unknown price.
 *
 * Scryfall has no US dollar price for some printings, so a deck row may hold
 * none. Such a row used to add $0.00 to its deck's price without a word, and
 * the deck with the missing prices read as the cheaper one.
 *
 * Sociable: the real panel, comparison and catalogs. The decks come in through
 * the panel's own `loadDeck` port.
 */
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders } from "@/test/render";
import { DeckComparisonPanel } from "./DeckComparisonPanel";

const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring", price: 2 });
const ARCANE_SIGNET = aDeckCard({
  id: "signet",
  name: "Arcane Signet",
  price: 1,
});
const TEN_UNPRICED_ISLANDS = aDeckCard({
  id: "island",
  name: "Island",
  quantity: 10,
  price: null,
});

/** Each served locale's words for the button and the tile. */
const WORDS = {
  en: { compare: "Compare decks", estimatedPrice: "Estimated price" },
  fr: { compare: "Comparer les decks", estimatedPrice: "Prix estimé" },
} as const;

type Locale = keyof typeof WORDS;

/** Compares two decks holding these rows, as a player does from My Decks. */
function comparePlayersDecks(
  first: readonly DeckCard[],
  second: readonly DeckCard[],
  locale: Locale = "en"
): void {
  const decksById = new Map([
    ["deck-a", first],
    ["deck-b", second],
  ]);
  renderWithProviders(
    <DeckComparisonPanel
      decks={[
        { id: "deck-a", name: "Control" },
        { id: "deck-b", name: "Midrange" },
      ]}
      loadDeck={async (id) => ({ cards: decksById.get(id) ?? [] })}
    />,
    { locale }
  );
  fireEvent.click(screen.getByRole("button", { name: WORDS[locale].compare }));
}

/**
 * @returns the Estimated price tile as read: its label, then both decks'
 *   prices, with French's no-break spaces written as plain ones
 */
async function estimatedPriceTile(locale: Locale = "en"): Promise<string> {
  const label = await screen.findByText(WORDS[locale].estimatedPrice);
  return (label.parentElement?.textContent ?? "").replaceAll(/\s/g, " ");
}

describe("DeckComparisonPanel, when a card has no price", () => {
  it("shows the known total of a deck and how many of its cards have no price", async () => {
    comparePlayersDecks([SOL_RING, TEN_UNPRICED_ISLANDS], [ARCANE_SIGNET]);

    expect(await estimatedPriceTile()).toBe(
      "Estimated price$2.00 · 10 without price → $1.00"
    );
  });

  it("says no price, never $0.00, for a deck without a single priced card", async () => {
    comparePlayersDecks([SOL_RING], [TEN_UNPRICED_ISLANDS]);

    expect(await estimatedPriceTile()).toBe("Estimated price$2.00 → no price");
  });

  it("says it in the player's language, for a single card too", async () => {
    const oneUnpricedIsland = { ...TEN_UNPRICED_ISLANDS, quantity: 1 };
    comparePlayersDecks(
      [SOL_RING, oneUnpricedIsland],
      [oneUnpricedIsland],
      "fr"
    );

    expect(await estimatedPriceTile("fr")).toBe(
      "Prix estimé2,00 $US · 1 sans prix → sans prix"
    );
  });
});

describe("DeckComparisonPanel, when every price it needs is known", () => {
  it("shows the two totals alone", async () => {
    comparePlayersDecks([SOL_RING, ARCANE_SIGNET], [ARCANE_SIGNET]);

    expect(await estimatedPriceTile()).toBe("Estimated price$3.00 → $1.00");
  });

  it("keeps $0.00 for an empty deck, whose price is known", async () => {
    comparePlayersDecks([SOL_RING], []);

    expect(await estimatedPriceTile()).toBe("Estimated price$2.00 → $0.00");
  });

  it("says nothing of an unpriced Sideboard or Considering card, which the price leaves out", async () => {
    comparePlayersDecks(
      [SOL_RING, { ...TEN_UNPRICED_ISLANDS, zone: "sideboard" }],
      [ARCANE_SIGNET, { ...TEN_UNPRICED_ISLANDS, zone: "maybeboard" }]
    );

    expect(await estimatedPriceTile()).toBe("Estimated price$2.00 → $1.00");
  });
});
