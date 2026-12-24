/**
 * A deck its site lists as Duel Commander, imported from its address (I-42 requirement 3.6): the
 * preview offers to put the open deck in that format, and never adds its cards to a Commander deck
 * without saying so.
 *
 * Sociable: the real dialog, lookup and deck store. MSW answers at the HTTP boundary with the
 * in-memory deck API and the Scryfall stand-in.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import type { UrlImportResult } from "@/lib/import/url-import";
import { logger } from "@/lib/logger";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { scryfallStandInHandlers } from "@/test/scryfall-stand-in";
import { ImportDialog } from "./ImportDialog";

const DUEL_DECK: UrlImportResult = {
  name: "Talrand",
  source: "archidekt",
  format: "duel",
  cards: [
    {
      name: "Talrand, Sky Summoner",
      quantity: 1,
      isCommander: true,
      isPartner: false,
      zone: "main",
    },
    {
      name: "Counterspell",
      quantity: 1,
      isCommander: false,
      isPartner: false,
      zone: "main",
    },
  ],
  ignored: [],
};

const deckApi = createInMemoryDeckApi();
const server = setupMsw(
  http.post("/api/import/url", () => HttpResponse.json(DUEL_DECK)),
  ...deckApiHandlers(deckApi),
  ...scryfallStandInHandlers()
);

/** Previews {@link DUEL_DECK} over an open deck, and gives the hands to go on. */
async function previewOver(
  deck: Partial<Deck> = {},
  locale: "en" | "fr" = "en"
) {
  const words =
    locale === "fr"
      ? { tab: "Depuis une URL", box: /publicId moxfield/, go: "Importer" }
      : { tab: "From URL", box: /moxfield publicId/, go: "Import" };
  useDeckStore.setState({
    decks: { "deck-1": aDeck({ id: "deck-1", ...deck }) },
    activeDeckId: "deck-1",
  });
  const user = userEvent.setup();
  renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />, { locale });
  await user.click(screen.getByRole("button", { name: words.tab }));
  await user.type(
    screen.getByRole("textbox", { name: words.box }),
    "https://archidekt.com/decks/23088237"
  );
  await user.click(screen.getByRole("button", { name: words.go }));
  await screen.findByText(/Talrand.*Archidekt/);
  return user;
}

const offer = () =>
  screen.getByRole("checkbox", { name: "Set my deck to Duel Commander" });
const confirm = () =>
  screen.getByRole("button", { name: "Import this preview" });
const openDeck = () => useDeckStore.getState().getActiveDeck();

beforeEach(() => {
  deckApi.reset();
  deckApi.seedDeck(emptyApiDeck("deck-1"));
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("Importing a deck its site lists as Duel Commander", () => {
  it("offers the format, ticked for an empty deck, and saves it with the cards", async () => {
    const user = await previewOver();
    expect(
      screen.getByText(
        "Archidekt lists this deck as Duel Commander, and yours is in Commander. The two formats have different ban lists."
      )
    ).toBeVisible();
    expect(offer()).toBeChecked();

    await user.click(confirm());

    await waitFor(() =>
      expect(openDeck()?.cards.map((card) => card.name)).toEqual([
        "Counterspell",
      ])
    );
    expect(openDeck()).toMatchObject({
      format: "duel",
      commander: { name: "Talrand, Sky Summoner" },
    });
    expect(deckApi.updateDeck).toHaveBeenCalledWith("deck-1", {
      format: "duel",
    });
  });

  it("keeps the deck's format when the player unticks the offer", async () => {
    const user = await previewOver();

    await user.click(offer());
    await user.click(confirm());

    await waitFor(() => expect(openDeck()?.cards).toHaveLength(1));
    expect(openDeck()?.format).toBe("commander");
    expect(deckApi.updateDeck).not.toHaveBeenCalled();
  });

  // The cards already there were chosen for the deck's own format.
  it.each([
    { holding: "a card", deck: { cards: [aDeckCard({ id: "held" })] } },
    { holding: "a commander", deck: { commander: aDeckCard({ id: "held" }) } },
  ])("leaves the offer unticked for a deck with $holding", async ({ deck }) => {
    await previewOver(deck);

    expect(offer()).not.toBeChecked();
  });

  it("reads the commander as the format picked reads it", async () => {
    const user = await previewOver({ format: "modern" });
    expect(
      screen.getByText("Commanders: Talrand, Sky Summoner")
    ).toBeInTheDocument();

    await user.click(offer());

    // CR 903.3: Modern has no commander, so the card joins the main deck.
    expect(screen.getByText("Commanders: —")).toBeInTheDocument();
  });

  it("imports nothing when the format could not be saved, and can try again", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const user = await previewOver();
    server.use(
      http.patch(
        "/api/decks/deck-1",
        () => HttpResponse.json({ error: "down" }, { status: 500 }),
        { once: true }
      )
    );

    await user.click(confirm());

    expect(
      await screen.findByText(
        "The format could not be saved, so nothing was imported. Try again."
      )
    ).toBeVisible();
    expect(openDeck()).toMatchObject({ format: "commander", cards: [] });

    await user.click(confirm());
    await waitFor(() => expect(openDeck()?.format).toBe("duel"));
    await waitFor(() => expect(openDeck()?.cards).toHaveLength(1));
  });

  it("offers nothing to a Duel Commander deck", async () => {
    await previewOver({ format: "duel" });

    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("offers nothing when the site names no format the app reads", async () => {
    const { format: _format, ...unlabelled } = DUEL_DECK;
    server.use(
      http.post("/api/import/url", () => HttpResponse.json(unlabelled))
    );
    await previewOver();

    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("makes the offer in French", async () => {
    await previewOver({}, "fr");

    expect(
      screen.getByRole("checkbox", {
        name: "Passer mon deck en Duel Commander",
      })
    ).toBeChecked();
    expect(
      screen.getByText(
        "Archidekt classe ce deck en Duel Commander, et le vôtre est en Commander. Les deux formats n’ont pas la même liste de cartes bannies."
      )
    ).toBeVisible();
  });
});
