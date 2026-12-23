/**
 * A text with a Commander heading, imported into a deck whose format has no commander: CR 903.3
 * gives one to the Commander variants only, so the cards under the heading are cards of the main
 * deck, as Bulk Edit reads them (`decklist-command-zone.ts`).
 *
 * Sociable: the real dialog, parser, lookup and deck store. MSW answers at the HTTP boundary with
 * the in-memory deck API and the Scryfall stand-in.
 */
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ALL_FORMATS,
  FORMAT_CONFIG,
  type DeckFormat,
} from "@/lib/deck/formats";
import { useDeckStore } from "@/lib/deck/store";
import { aDeck } from "@/test/builders/deck";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { scryfallStandInHandlers } from "@/test/scryfall-stand-in";
import { ImportDialog } from "./ImportDialog";

const LIST =
  "Commander\n1 Talrand, Sky Summoner\n1 Counterspell\n\nDeck\n4 Lightning Bolt";

const CONSTRUCTED = ALL_FORMATS.filter(
  (format) => !FORMAT_CONFIG[format].hasCommander
);

const deckApi = createInMemoryDeckApi();
setupMsw(...deckApiHandlers(deckApi), ...scryfallStandInHandlers());

/** Opens a deck of `format` and previews {@link LIST} in the dialog. */
async function previewIn(format: DeckFormat): Promise<HTMLElement> {
  useDeckStore.setState({
    decks: { "deck-1": aDeck({ id: "deck-1", format }) },
    activeDeckId: "deck-1",
  });
  renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />);
  fireEvent.change(
    screen.getByRole("textbox", { name: "Decklist to import" }),
    { target: { value: LIST } }
  );
  fireEvent.click(screen.getByRole("button", { name: "Preview decklist" }));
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
