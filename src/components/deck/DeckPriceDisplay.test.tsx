import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { screen } from "@testing-library/react";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { DeckPriceDisplay } from "./DeckPriceDisplay";

function openDeckWith(cards: DeckCard[]) {
  const deck = aDeck({ cards });
  useDeckStore.setState({ decks: { [deck.id]: deck }, activeDeckId: deck.id });
}

function rowFor(label: string): HTMLElement {
  const row = screen.getByText(label).closest("div")?.parentElement;
  if (!row) throw new Error(`no row for ${label}`);
  return row;
}

describe("DeckPriceDisplay", () => {
  beforeEach(() => {
    // The store persists through fetch; nothing here reaches the network.
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    useDeckStore.setState({ decks: {}, activeDeckId: null });
  });

  it("shows the total without basic lands under the total value", () => {
    openDeckWith([
      aDeckCard({ id: "staples", typeLine: "Artifact", price: 403.5 }),
      aDeckCard({
        id: "forests",
        typeLine: "Basic Land — Forest",
        price: 0.3,
        quantity: 30,
      }),
    ]);

    renderWithProviders(<DeckPriceDisplay />);

    expect(rowFor("Total value")).toHaveTextContent(/USD\s412\.50/);
    expect(rowFor("Without basic lands")).toHaveTextContent(/USD\s403\.50/);
  });

  it("shows no second line when the deck holds no basic land", () => {
    openDeckWith([aDeckCard({ id: "sol", typeLine: "Artifact", price: 2 })]);

    renderWithProviders(<DeckPriceDisplay />);

    expect(screen.getByText("Total value")).toBeInTheDocument();
    expect(screen.queryByText("Without basic lands")).not.toBeInTheDocument();
  });

  it("leaves out Snow-Covered Forest but keeps Dryad Arbor (CR 205.4c)", () => {
    openDeckWith([
      aDeckCard({ id: "snow", typeLine: "Basic Snow Land — Forest", price: 1 }),
      aDeckCard({
        id: "arbor",
        typeLine: "Land Creature — Forest Dryad",
        price: 20,
      }),
      aDeckCard({ id: "sol", typeLine: "Artifact", price: 5 }),
    ]);

    renderWithProviders(<DeckPriceDisplay />);

    expect(rowFor("Total value")).toHaveTextContent(/USD\s26\.00/);
    expect(rowFor("Without basic lands")).toHaveTextContent(/USD\s25\.00/);
  });

  it("says no amount is saved, with no zero and no second line, when no played card has a price", () => {
    openDeckWith([
      aDeckCard({ id: "sol", typeLine: "Artifact", price: null }),
      aDeckCard({
        id: "island",
        typeLine: "Basic Land — Island",
        price: null,
        quantity: 30,
      }),
    ]);

    renderWithProviders(<DeckPriceDisplay />);

    expect(rowFor("Total value")).toHaveTextContent(
      /No USD saved.*No EUR saved/
    );
    expect(screen.queryByText(/0\.00/)).not.toBeInTheDocument();
    expect(screen.queryByText("Without basic lands")).not.toBeInTheDocument();
  });

  it("shows the known total and counts the copies without dollars in a partly priced deck", () => {
    openDeckWith([
      aDeckCard({ id: "sol", typeLine: "Artifact", price: 2 }),
      aDeckCard({
        id: "unpriced",
        typeLine: "Instant",
        price: null,
        quantity: 3,
      }),
    ]);

    renderWithProviders(<DeckPriceDisplay />);

    expect(rowFor("Total value")).toHaveTextContent(/USD\s2\.00/);
    expect(screen.getByText("3 cards with no USD saved")).toBeInTheDocument();
  });

  it("says no amount is saved in French", () => {
    openDeckWith([aDeckCard({ id: "sol", typeLine: "Artifact", price: null })]);

    renderWithProviders(<DeckPriceDisplay />, { locale: "fr" });

    expect(rowFor("Valeur totale")).toHaveTextContent(
      /Aucun prix en USD enregistré.*Aucun prix en EUR enregistré/
    );
  });

  it("shows nothing for a deck with no card", () => {
    openDeckWith([]);

    const { container } = renderWithProviders(<DeckPriceDisplay />);

    expect(container).toBeEmptyDOMElement();
  });

  it("writes the second line in French", () => {
    openDeckWith([
      aDeckCard({ id: "sol", typeLine: "Artifact", price: 5 }),
      aDeckCard({ id: "island", typeLine: "Basic Land — Island", price: 0.5 }),
    ]);

    renderWithProviders(<DeckPriceDisplay />, { locale: "fr" });

    expect(rowFor("Sans les terrains de base")).toHaveTextContent(/5,00\s*USD/);
  });

  // I-96 slice 4
  const HINT = /have none until you change their printing/;

  it("shows the euros saved with the cards beside the dollars, and says where both come from", () => {
    openDeckWith([
      aDeckCard({ id: "sol", price: 1000, priceEur: 850.5 }),
      aDeckCard({ id: "rats", price: 0.5, priceEur: 0.25, quantity: 30 }),
    ]);

    renderWithProviders(<DeckPriceDisplay />);

    expect(rowFor("Total value")).toHaveTextContent(
      /USD\s1,015\.00\s*EUR\s858\.00$/
    );
    expect(
      screen.getByText(/^Scryfall prices saved with each card, not a quote\./)
    ).toBeInTheDocument();
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
  });

  it("counts the copies without euros, and says how an older card gets them", () => {
    openDeckWith([
      aDeckCard({ id: "sol", price: 2, priceEur: 1.5 }),
      aDeckCard({ id: "older", price: 1, quantity: 4 }),
    ]);

    renderWithProviders(<DeckPriceDisplay />);

    expect(rowFor("Total value")).toHaveTextContent(
      /USD\s6\.00\s*EUR\s1\.50\s*4 cards with no EUR saved$/
    );
    expect(screen.getByText(HINT)).toBeInTheDocument();
  });

  it("writes both totals the French way in French", () => {
    openDeckWith([
      aDeckCard({ id: "sol", price: 1234.5, priceEur: 1000 }),
      aDeckCard({ id: "older", price: 1, priceEur: null }),
    ]);

    renderWithProviders(<DeckPriceDisplay />, { locale: "fr" });

    expect(rowFor("Valeur totale")).toHaveTextContent(
      /1\s235,50\sUSD\s*1\s000,00\sEUR\s*1 carte sans prix en EUR enregistré$/
    );
  });
});
