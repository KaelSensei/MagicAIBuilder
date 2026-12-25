/**
 * The import preview of a list whose basic lands the deck already holds: an
 * import adds to the deck, so importing the same list twice doubles them. The
 * preview says so before anything is written, and does not stand in the way.
 *
 * Sociable: the real dialog, lookup and deck store. MSW answers at the HTTP
 * boundary with the in-memory deck API and the Scryfall stand-in.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { UrlImportResult } from "@/lib/import/url-import";
import { SCRYFALL_API } from "@/lib/scryfall/constants";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi } from "@/test/in-memory-deck-api";
import type { TestLocale } from "@/test/intl-catalogs";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { ImportDialog } from "./ImportDialog";

const FOREST = aScryfallCard({
  id: "forest",
  name: "Forest",
  type_line: "Basic Land — Forest",
});

const FOREST_DECK: UrlImportResult = {
  name: "Stompy",
  source: "archidekt",
  cards: [
    {
      name: "Forest",
      quantity: 10,
      isCommander: false,
      isPartner: false,
      zone: "main",
    },
  ],
  ignored: [],
};

const deckApi = createInMemoryDeckApi();
setupMsw(
  http.post("/api/import/url", () => HttpResponse.json(FOREST_DECK)),
  http.post(`${SCRYFALL_API}/cards/collection`, () =>
    HttpResponse.json({ object: "list", not_found: [], data: [FOREST] })
  ),
  ...deckApiHandlers(deckApi)
);

/** Opens the import over a deck that holds `forests` Forest. */
function openImport(forests: number, locale: TestLocale = "en") {
  const cards =
    forests === 0
      ? []
      : [
          aDeckCard({
            id: "row-forest",
            scryfallId: FOREST.id,
            name: "Forest",
            typeLine: FOREST.type_line,
            quantity: forests,
          }),
        ];
  useDeckStore.setState({
    decks: { "deck-1": aDeck({ id: "deck-1", cards }) },
    activeDeckId: "deck-1",
  });
  renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />, { locale });
  return userEvent.setup();
}

beforeEach(() => deckApi.reset());

describe("ImportDialog, a list whose basics the deck already holds", () => {
  it("says before the import how many are held and added, then imports", async () => {
    const user = openImport(5);
    await user.type(screen.getByRole("textbox"), "10 Forest");
    await user.click(screen.getByRole("button", { name: "Preview decklist" }));

    const line = await screen.findByText(
      "Forest: 5 in the deck, 10 more, 15 after the import"
    );
    expect(line).toBeVisible();
    expect(
      screen.getByText(
        "Your deck already holds these basic lands. The import adds to them and replaces nothing:"
      )
    ).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: "Import this preview" })
    );

    await waitFor(() =>
      expect(useDeckStore.getState().getActiveDeck()?.cards[0]?.quantity).toBe(
        15
      )
    );
    // The figures stay those of the import, whatever the deck holds since.
    expect(line).toHaveTextContent(
      "Forest: 5 in the deck, 10 more, 15 after the import"
    );
  });

  it("says it in French", async () => {
    const user = openImport(5, "fr");
    await user.type(screen.getByRole("textbox"), "10 Forest");
    await user.click(
      screen.getByRole("button", { name: "Prévisualiser la liste" })
    );

    expect(
      await screen.findByText(
        "Forest : 5 dans le deck, 10 de plus, 15 après l’import"
      )
    ).toBeVisible();
    expect(
      screen.getByText(
        "Votre deck contient déjà ces terrains de base. L’import en ajoute, il ne remplace rien :"
      )
    ).toBeVisible();
  });

  it("says it for a deck fetched from its address", async () => {
    const user = openImport(5);
    await user.click(screen.getByRole("button", { name: "From URL" }));
    await user.type(
      screen.getByRole("textbox", { name: /moxfield publicId/ }),
      "https://archidekt.com/decks/1"
    );
    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(
      await screen.findByText(
        "Forest: 5 in the deck, 10 more, 15 after the import"
      )
    ).toBeVisible();
  });

  it("says nothing when the deck holds none", async () => {
    const user = openImport(0);
    await user.type(screen.getByRole("textbox"), "10 Forest");
    await user.click(screen.getByRole("button", { name: "Preview decklist" }));

    await screen.findByRole("button", { name: "Import this preview" });
    expect(
      screen.queryByText(/already holds these basic lands/)
    ).not.toBeInTheDocument();
  });
});
