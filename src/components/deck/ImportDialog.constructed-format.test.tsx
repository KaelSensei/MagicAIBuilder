/**
 * A text with a Commander heading, or a deck whose site marks a commander, imported into a deck
 * whose format has none: CR 903.3 gives one to the Commander variants only, so those cards are
 * cards of the main deck, as Bulk Edit reads them (`decklist-command-zone.ts`).
 *
 * Sociable: the real dialog, parser, lookup and deck store. MSW answers at the HTTP boundary with
 * the in-memory deck API and the Scryfall stand-in.
 */
import { fireEvent, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ALL_FORMATS,
  FORMAT_CONFIG,
  type DeckFormat,
} from "@/lib/deck/formats";
import { useDeckStore } from "@/lib/deck/store";
import type { UrlImportCard, UrlImportResult } from "@/lib/import/url-import";
import { aDeck } from "@/test/builders/deck";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { scryfallStandInHandlers } from "@/test/scryfall-stand-in";
import { ImportDialog } from "./ImportDialog";

const LIST =
  "Commander\n1 Talrand, Sky Summoner\n1 Counterspell\n\nDeck\n4 Lightning Bolt";

/** A main-deck card as a site's importer reads it. */
function aSiteCard(
  name: string,
  details: Partial<UrlImportCard> = {}
): UrlImportCard {
  return {
    name,
    quantity: 1,
    isCommander: false,
    isPartner: false,
    zone: "main",
    ...details,
  };
}

/** {@link LIST} as a site gives it, with one more line no card answers. */
const SITE_DECK: UrlImportResult = {
  name: "Talrand",
  source: "moxfield",
  cards: [
    aSiteCard("Lightning Bolt", { quantity: 4 }),
    aSiteCard("Talrand, Sky Summoner", { isCommander: true }),
    aSiteCard("Counterspell", { isPartner: true }),
    aSiteCard("Definitely Not A Card", { quantity: 3 }),
  ],
  ignored: [],
};

const CONSTRUCTED = ALL_FORMATS.filter(
  (format) => !FORMAT_CONFIG[format].hasCommander
);

const deckApi = createInMemoryDeckApi();
setupMsw(
  http.post("/api/import/url", () => HttpResponse.json(SITE_DECK)),
  ...deckApiHandlers(deckApi),
  ...scryfallStandInHandlers()
);

/** Shows the dialog on an open deck of `format`. */
function openDialogIn(format: DeckFormat): void {
  useDeckStore.setState({
    decks: { "deck-1": aDeck({ id: "deck-1", format }) },
    activeDeckId: "deck-1",
  });
  renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />);
}

/** Previews {@link LIST} in a deck of `format`. */
async function previewIn(format: DeckFormat): Promise<HTMLElement> {
  openDialogIn(format);
  fireEvent.change(
    screen.getByRole("textbox", { name: "Decklist to import" }),
    { target: { value: LIST } }
  );
  fireEvent.click(screen.getByRole("button", { name: "Preview decklist" }));
  return screen.findByRole("button", { name: "Import this preview" });
}

/** Fetches {@link SITE_DECK} from its address, into a deck of `format`, up to its preview. */
async function previewFromAddressIn(format: DeckFormat): Promise<HTMLElement> {
  openDialogIn(format);
  fireEvent.click(screen.getByRole("button", { name: "From URL" }));
  fireEvent.change(screen.getByRole("textbox", { name: /moxfield publicId/ }), {
    target: { value: "https://moxfield.com/decks/abc123" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Import" }));
  return screen.findByRole("button", { name: "Import this preview" });
}

/** The open deck: its commander, its partner and its rows. */
function deckHeld() {
  const deck = useDeckStore.getState().getActiveDeck();
  return {
    commander: deck?.commander?.name ?? null,
    partner: deck?.partner?.name ?? null,
    rows: deck?.cards.map(
      (card) => `${card.quantity} ${card.name} [${card.zone}]`
    ),
  };
}

beforeEach(() => {
  deckApi.reset();
  deckApi.seedDeck(emptyApiDeck("deck-1"));
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("Importing a list with a Commander heading", () => {
  it.each(CONSTRUCTED)(
    "seats nobody in %s, and adds the cards to the main deck",
    async (format) => {
      const confirm = await previewIn(format);

      expect(
        screen.getByText("Main 6 · Sideboard 0 · Maybeboard 0")
      ).toBeInTheDocument();
      expect(screen.queryByText(/^Commanders:/)).not.toBeInTheDocument();
      fireEvent.click(confirm);
      expect(
        await screen.findByText("Successfully imported 3 cards.")
      ).toBeInTheDocument();

      expect(deckHeld()).toEqual({
        commander: null,
        partner: null,
        rows: [
          "1 Talrand, Sky Summoner [main]",
          "1 Counterspell [main]",
          "4 Lightning Bolt [main]",
        ],
      });
    }
  );

  it("still seats the commander in Brawl", async () => {
    fireEvent.click(await previewIn("brawl"));

    expect(
      await screen.findByText(/Successfully imported/)
    ).toBeInTheDocument();
    expect(deckHeld().commander).toBe("Talrand, Sky Summoner");
  });
});

describe("Importing from its address a deck whose site marks commanders", () => {
  it.each(CONSTRUCTED)(
    "seats nobody in %s, and adds the cards to the main deck",
    async (format) => {
      const confirm = await previewFromAddressIn(format);

      expect(screen.getByText("Commanders: —")).toBeInTheDocument();
      fireEvent.click(confirm);
      expect(
        await screen.findByText(/^Imported “Talrand”: 3 cards added/)
      ).toBeInTheDocument();

      expect(deckHeld()).toEqual({
        commander: null,
        partner: null,
        rows: [
          "1 Talrand, Sky Summoner [main]",
          "1 Counterspell [main]",
          "4 Lightning Bolt [main]",
        ],
      });
    }
  );

  it("still seats the commander in Brawl", async () => {
    fireEvent.click(await previewFromAddressIn("brawl"));

    expect(await screen.findByText(/^Imported “Talrand”/)).toBeInTheDocument();
    expect(deckHeld().commander).toBe("Talrand, Sky Summoner");
  });

  it("counts only the cards the import adds", async () => {
    await previewFromAddressIn("modern");

    expect(
      screen.getByText("Main 6 · Sideboard 0 · Maybeboard 0")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Talrand from Moxfield: 6 cards across 1 zones.")
    ).toBeInTheDocument();
    expect(screen.getByText("• Definitely Not A Card")).toBeInTheDocument();
  });
});
