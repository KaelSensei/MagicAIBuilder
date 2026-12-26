/**
 * A list copied from another deck site, with that site's tags, labels and commander mark
 * (I-62 slice 1): its cards are found, and the preview says which tags the deck will not keep
 * (I-37 requirement 7.6), before anything is written.
 *
 * Sociable: the real dialog, deck store, lookup and Scryfall client. MSW answers at the HTTP
 * boundary with the in-memory deck API and the Scryfall stand-in.
 */
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { UrlImportCard, UrlImportResult } from "@/lib/import/url-import";
import { aDeck } from "@/test/builders/deck";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import type { TestLocale } from "@/test/intl-catalogs";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { scryfallStandInHandlers } from "@/test/scryfall-stand-in";
import { ImportDialog } from "./ImportDialog";

const deckApi = createInMemoryDeckApi();
const server = setupMsw(
  ...deckApiHandlers(deckApi),
  ...scryfallStandInHandlers()
);

function renderDialog(locale: TestLocale = "en"): void {
  renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />, { locale });
}

function paste(decklist: string): void {
  fireEvent.change(screen.getByPlaceholderText(/Atraxa, Praetors' Voice/), {
    target: { value: decklist },
  });
}

beforeEach(() => {
  deckApi.reset();
  deckApi.seedDeck(emptyApiDeck("deck-1"));
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useDeckStore.setState({
    decks: { "deck-1": aDeck({ id: "deck-1" }) },
    activeDeckId: "deck-1",
  });
});

describe("Importing a list copied from another deck site", () => {
  it("finds the cards, and names each tag and label it leaves out once", async () => {
    const user = userEvent.setup();
    renderDialog();
    paste(
      "1 Sol Ring #Ramp #!Staple\n1 Counterspell #Ramp\n1 Lightning Bolt ^To buy,#37d67a^"
    );

    await user.click(screen.getByRole("button", { name: "Preview decklist" }));

    expect(
      await screen.findByText(
        "Tags and labels left out, a deck does not keep them (3 cards): #Ramp, #!Staple, To buy"
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/Cards not found/)).not.toBeInTheDocument();
  });

  it("says it in French, and nothing for a list without tags", async () => {
    const user = userEvent.setup();
    renderDialog("fr");
    paste("1 Sol Ring #Ramp");
    await user.click(
      screen.getByRole("button", { name: "Prévisualiser la liste" })
    );

    expect(
      await screen.findByText(
        "Étiquettes laissées de côté, un deck ne les garde pas (1 carte) : #Ramp"
      )
    ).toBeInTheDocument();

    paste("1 Sol Ring");
    await user.click(
      screen.getByRole("button", { name: "Prévisualiser la liste" })
    );
    await screen.findByText("Aperçu prêt. Vérifiez-le avant l’import.");
    expect(screen.queryByText(/Étiquettes/)).not.toBeInTheDocument();
  });

  it.each([
    ["en", "Preview decklist", "Lines with 0 copies, left out: Island"],
    [
      "fr",
      "Prévisualiser la liste",
      "Lignes à 0\u00a0exemplaire, laissées de côté\u00a0: Island",
    ],
  ] as const)(
    "names the lines with 0 copies it leaves out, in %s",
    async (locale, previewButton, note) => {
      const user = userEvent.setup();
      renderDialog(locale);
      paste("0 Island\n1 Sol Ring");

      await user.click(screen.getByRole("button", { name: previewButton }));

      expect(
        await screen.findByText(note, { normalizer: (text) => text })
      ).toBeInTheDocument();
    }
  );

  it("names the card marked *CMDR* as the commander in the preview", async () => {
    const user = userEvent.setup();
    renderDialog();
    paste("1x Talrand, Sky Summoner *CMDR*\n1x Sol Ring");

    await user.click(screen.getByRole("button", { name: "Preview decklist" }));

    expect(
      await screen.findByText("Commanders: Talrand, Sky Summoner")
    ).toBeInTheDocument();
    expect(screen.queryByText(/Cards not found/)).not.toBeInTheDocument();
  });

  it("names the tags a site's text list carries in the preview of a URL import", async () => {
    const solRing: UrlImportCard = {
      name: "Sol Ring",
      quantity: 1,
      isCommander: false,
      isPartner: false,
      zone: "main",
      tags: ["#Ramp"],
    };
    const fetched: UrlImportResult = {
      name: "Tagged",
      source: "mtgdecks",
      cards: [solRing, { ...solRing, name: "Counterspell", tags: undefined }],
      ignored: [],
    };
    server.use(http.post("/api/import/url", () => HttpResponse.json(fetched)));
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole("button", { name: "From URL" }));
    await user.type(
      screen.getByRole("textbox", { name: /moxfield publicId/ }),
      "https://mtgdecks.net/Commander/tagged"
    );
    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(
      await screen.findByText(
        "Tags and labels left out, a deck does not keep them (1 card): #Ramp"
      )
    ).toBeInTheDocument();
  });
});
