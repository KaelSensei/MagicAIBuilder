/**
 * I-06, AC-06-05: the collection page's Total Value never shows a zero in
 * place of an unknown price.
 *
 * Scryfall has no US dollar price for some printings, so an owned row may hold
 * none. Such a row used to add $0.00 to the total without a word.
 *
 * Sociable at the HTTP boundary: the real page, collection store and catalogs.
 * MSW serves `GET /api/collection`; a request no handler serves fails the test.
 */
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { useCollectionStore } from "@/lib/collection/store";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { CollectionPageClient } from "./CollectionPageClient";

/** An owned row as `GET /api/collection` sends it, reduced to what sets its value. */
interface OwnedRow {
  readonly name: string;
  readonly quantity: number;
  /** Per copy, in US dollars; `null` when Scryfall has no price. */
  readonly price: number | null;
}

const TWO_SOL_RINGS: OwnedRow = { name: "Sol Ring", quantity: 2, price: 1.5 };
const TEN_UNPRICED_ISLANDS: OwnedRow = {
  name: "Island",
  quantity: 10,
  price: null,
};

const server = setupMsw();

/** Makes the server hold these rows as the player's whole collection. */
function thePlayerOwns(...rows: readonly OwnedRow[]): void {
  server.use(
    http.get("/api/collection", () =>
      HttpResponse.json(
        rows.map((row) => ({
          ...row,
          id: `owned-${row.name}`,
          scryfallId: `printing-${row.name}`,
          foil: false,
          condition: "NM",
          acquiredAt: null,
          imageUri: "",
          createdAt: "2026-12-01T00:00:00.000Z",
        }))
      )
    )
  );
}

/** @returns the whole Total Value card as read: its label, its amount, its note */
async function totalValueCard(label = "Total Value"): Promise<string> {
  const card = (await screen.findByText(label)).parentElement;
  return card?.textContent ?? "";
}

beforeEach(() => {
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
});

describe("the collection's Total Value, when a price is unknown", () => {
  it("totals the known prices and says how many copies have none", async () => {
    thePlayerOwns(TWO_SOL_RINGS, TEN_UNPRICED_ISLANDS);

    renderWithProviders(<CollectionPageClient />);

    expect(await totalValueCard()).toBe(
      "Total Value$3.00Price unavailable for 10 copies"
    );
  });

  it("shows a dash, never $0.00, when no owned card has a price", async () => {
    thePlayerOwns(TEN_UNPRICED_ISLANDS);

    renderWithProviders(<CollectionPageClient />);

    expect(await totalValueCard()).toBe(
      "Total Value—Price unavailable for 10 copies"
    );
  });

  it("says it in the player's language, for a single copy too", async () => {
    thePlayerOwns(TWO_SOL_RINGS, { ...TEN_UNPRICED_ISLANDS, quantity: 1 });

    renderWithProviders(<CollectionPageClient />, { locale: "fr" });

    expect(await totalValueCard("Valeur totale")).toMatch(
      /^Valeur totale3,00.*Prix indisponible pour 1 exemplaire$/
    );
  });
});

describe("the collection's Total Value, when every price is known", () => {
  it("shows the total alone", async () => {
    thePlayerOwns(TWO_SOL_RINGS);

    renderWithProviders(<CollectionPageClient />);

    expect(await totalValueCard()).toBe("Total Value$3.00");
  });

  it("keeps $0.00 for an empty collection, whose value is known", async () => {
    thePlayerOwns();

    renderWithProviders(<CollectionPageClient />);

    expect(await totalValueCard()).toBe("Total Value$0.00");
  });
});
