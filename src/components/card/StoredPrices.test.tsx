/**
 * The two prices saved with a card of the deck, in the list row and in the
 * table (I-96 slice 4). Sociable: the real row, table and catalogues.
 */
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DeckCard } from "@/lib/deck/types";
import { DeckTableView } from "@/components/deck/DeckTableView";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders } from "@/test/render";
import { CardListItem } from "./CardListItem";

const LIST = "the list row";
const TABLE = "the table row";

/** Shows a card in one of the two views, and returns the prices a screen reader hears the name of. */
function pricesIn(
  view: typeof LIST | typeof TABLE,
  prices: Pick<DeckCard, "price" | "priceEur">,
  locale: "en" | "fr" = "en"
): HTMLElement {
  const card = aDeckCard({ id: "ring", name: "Sol Ring", ...prices });
  renderWithProviders(
    view === LIST ? (
      <CardListItem card={card} />
    ) : (
      <DeckTableView
        deckId="deck-1"
        format="commander"
        cardGroups={[{ key: "other", cards: [card] }]}
        violationCardIds={new Set()}
        admissions={new Map()}
        onRemoveCard={() => undefined}
        picking={{ isOn: false, ids: new Set(), toggle: () => undefined }}
      />
    ),
    { locale }
  );
  const name =
    locale === "fr" ? "Prix Scryfall enregistrés" : "Saved Scryfall prices";
  const shown = screen.getByText(name).parentElement;
  if (!shown) throw new Error("no prices");
  return shown;
}

/** What they say, one text per currency, with plain spaces. */
const said = (prices: HTMLElement) =>
  within(prices)
    .getAllByText(/USD|EUR/)
    .map((line) => line.textContent?.replaceAll(/\s/g, " "));

describe.each([LIST, TABLE] as const)("the prices of %s", (view) => {
  it("are both amounts, dollars first, each with its currency", () => {
    expect(said(pricesIn(view, { price: 1234.5, priceEur: 987 }))).toEqual([
      "USD 1,234.50",
      "EUR 987.00",
    ]);
  });

  it("are written the French way in French", () => {
    expect(
      said(pricesIn(view, { price: 1234.5, priceEur: 987 }, "fr"))
    ).toEqual(["1 234,50 USD", "987,00 EUR"]);
  });

  it("name the currency that is missing, never a zero", () => {
    expect(said(pricesIn(view, { price: 1.5, priceEur: null }))).toEqual([
      "USD 1.50",
      "No EUR",
    ]);
  });

  it("name the missing dollars beside the euros", () => {
    expect(said(pricesIn(view, { price: null, priceEur: 0.9 }, "fr"))).toEqual([
      "USD : aucun",
      "0,90 EUR",
    ]);
  });

  it("keep an amount of zero Scryfall sent", () => {
    expect(said(pricesIn(view, { price: 0, priceEur: 0 }))).toEqual([
      "USD 0.00",
      "EUR 0.00",
    ]);
  });

  // A guest deck saved in the browser before slice 4 has no `priceEur` at all.
  it("say a card saved before the euro price has none", () => {
    expect(said(pricesIn(view, { price: 1.5 }))).toEqual([
      "USD 1.50",
      "No EUR",
    ]);
  });
});
