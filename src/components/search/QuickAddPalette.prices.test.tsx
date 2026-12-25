/**
 * The prices of quick add's results (I-96 slice 2): Scryfall's dollars and euros on each row, a
 * missing one named as missing, and the source said once under the list.
 */
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderInBuilder } from "@/components/search/testing/render-in-builder";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { QuickAddPalette } from "./QuickAddPalette";

function renderResults(cards: readonly ScryfallCard[]) {
  return renderInBuilder(
    <QuickAddPalette
      open
      onOpenChange={vi.fn()}
      text="sol"
      onTextChange={vi.fn()}
      reading="name"
      onReadingChange={vi.fn()}
      scope={{ legality: "commander", identityClause: "id<=UG" }}
      cards={cards}
      phase="results"
      onAdd={vi.fn()}
    />
  );
}

const priced = (prices: ScryfallCard["prices"]) =>
  aScryfallCard({ id: "sol", name: "Sol Ring", prices });

beforeEach(() => {
  // jsdom lays nothing out, so it has no scrollIntoView.
  Element.prototype.scrollIntoView = vi.fn();
});

describe("QuickAddPalette: prices", () => {
  it("shows the dollars and the euros Scryfall sent, and names their source", () => {
    renderResults([priced({ usd: "1.50", eur: "1.20" })]);

    const row = screen.getByRole("option", { name: /Sol Ring/ });
    expect(row).toHaveTextContent(/USD\s1\.50/);
    expect(row).toHaveTextContent(/EUR\s1\.20/);
    expect(
      screen.getByText("Prices from Scryfall, not a quote.")
    ).toBeInTheDocument();
  });

  it("says which amount Scryfall did not send, and never shows a zero", () => {
    renderResults([priced({ usd: "1.50", eur: null })]);

    const row = screen.getByRole("option", { name: /Sol Ring/ });
    expect(row).toHaveTextContent(/USD\s1\.50/);
    expect(row).toHaveTextContent(/No EUR/);
    expect(row).not.toHaveTextContent(/EUR\s0/);
  });

  it("names no source when there is no card to price", () => {
    renderResults([]);

    expect(screen.queryByText(/not a quote/)).not.toBeInTheDocument();
  });
});
