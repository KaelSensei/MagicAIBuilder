/**
 * What a URL import does to the import dialog it ran in (I-62).
 *
 * A URL import that adds every card closes the dialog, and that close resets
 * the form like any other: the next opening shows the Plain Text tab and empty
 * fields. A URL import that fails keeps the dialog open with the URL.
 *
 * Sociable: the real `ImportDialog` and URL tab, the real deck store, lookup
 * helper and Scryfall client. MSW answers at the HTTP boundary: the app's URL
 * import route, the in-memory deck API and the Scryfall stand-in. Nothing
 * internal is mocked.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { FormatNotice, UrlImportResult } from "@/lib/import/url-import";
import { logger } from "@/lib/logger";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { scryfallStandInHandlers } from "@/test/scryfall-stand-in";
import { ImportDialog } from "./ImportDialog";

const DECK_URL = "https://moxfield.com/decks/abc123";

/** The route's answer for a one-card Moxfield deck whose card Scryfall knows. */
const FETCHED_DECK: UrlImportResult = {
  name: "Sol Ring and friends",
  source: "moxfield",
  cards: [
    {
      name: "Sol Ring",
      quantity: 1,
      isCommander: false,
      isPartner: false,
      zone: "main",
    },
  ],
  ignored: [],
};

/** The route's answer for an address with no deck behind it, and the dialog's words for it. */
const DECK_NOT_FOUND = {
  error: "Deck not found or is private.",
  code: "deck_not_found",
};
const DECK_NOT_FOUND_TEXT =
  "No deck at this address. Check the address, and that the deck is public.";

const deckApi = createInMemoryDeckApi();
const server = setupMsw(
  http.post("/api/import/url", () => HttpResponse.json(FETCHED_DECK)),
  ...deckApiHandlers(deckApi),
  ...scryfallStandInHandlers()
);

/** Hosts the dialog the way the header and the builder do: controlled, with a button that reopens it. */
function DialogHost() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open import
      </button>
      <ImportDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

function decklistBox() {
  return screen.getByPlaceholderText(/Atraxa, Praetors' Voice/);
}

function urlBox() {
  return screen.getByRole("textbox", { name: /moxfield publicId/ });
}

async function importFromUrl(user: UserEvent) {
  await user.click(screen.getByRole("button", { name: "From URL" }));
  await user.type(urlBox(), DECK_URL);
  await user.click(screen.getByRole("button", { name: "Import" }));
}

async function confirmPreview(user: UserEvent) {
  await user.click(
    await screen.findByRole("button", { name: "Import this preview" })
  );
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

afterEach(() => vi.restoreAllMocks());

describe("Importing a deck from a URL in the import dialog", () => {
  it("opens the dialog afresh after a successful import: the Plain Text tab and empty fields", async () => {
    const user = userEvent.setup();
    renderWithProviders(<DialogHost />);
    await user.type(decklistBox(), "1 Arcane Signet");

    await importFromUrl(user);
    await confirmPreview(user);
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    await user.click(screen.getByRole("button", { name: "Open import" }));

    expect(decklistBox()).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "From URL" }));
    expect(urlBox()).toHaveValue("");
  });

  it("keeps the dialog open with the URL when the import fails", async () => {
    server.use(
      http.post("/api/import/url", () =>
        HttpResponse.json(DECK_NOT_FOUND, { status: 422 })
      )
    );
    const user = userEvent.setup();
    renderWithProviders(<DialogHost />);

    await importFromUrl(user);

    expect(await screen.findByText(DECK_NOT_FOUND_TEXT)).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(urlBox()).toHaveValue(DECK_URL);
  });

  it.each([
    [
      { kind: "other-format", format: "Modern" },
      "Le format de ce deck est Modern : il ne suit peut-être pas les règles de Commander.",
    ],
    [
      { kind: "not-commander" },
      "Ce deck n’est peut-être pas au format Commander.",
    ],
    [
      { kind: "average-deck" },
      "C’est un deck moyen d’EDHREC, pas celui d’un joueur.",
    ],
  ] satisfies readonly (readonly [FormatNotice, string])[])(
    "says in French what the source says of the format: %j",
    async (formatNotice, text) => {
      server.use(
        http.post("/api/import/url", () =>
          HttpResponse.json({ ...FETCHED_DECK, formatNotice })
        )
      );
      const user = userEvent.setup();
      renderWithProviders(<DialogHost />, { locale: "fr" });
      await user.click(screen.getByRole("button", { name: "Depuis une URL" }));
      await user.type(
        screen.getByRole("textbox", { name: /publicId moxfield/ }),
        DECK_URL
      );
      await user.click(screen.getByRole("button", { name: "Importer" }));

      expect(await screen.findByText(text)).toBeInTheDocument();
    }
  );

  it("says the import failed, without the thrown text, when adding the cards throws", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    useDeckStore.setState({
      addCard: () => Promise.reject(new Error("[addCard] HTTP 500")),
    });
    const user = userEvent.setup();
    renderWithProviders(<DialogHost />);

    await importFromUrl(user);
    await confirmPreview(user);

    expect(await screen.findByText("Import failed.")).toBeInTheDocument();
    expect(screen.queryByText(/HTTP 500/)).not.toBeInTheDocument();
  });

  // I-39 functional requirement 2.2: a refusal ends in one action, not in a dead end.
  describe("when Moxfield refuses the request", () => {
    const REFUSAL = {
      error: "Moxfield refused MagicAIBuilder's request.",
      code: "moxfield_refused",
    };

    it("switches to the Plain Text tab in one press, ready to paste, when a deck URL is refused", async () => {
      server.use(
        http.post("/api/import/url", () =>
          HttpResponse.json(REFUSAL, { status: 422 })
        )
      );
      const user = userEvent.setup();
      renderWithProviders(<DialogHost />);
      await importFromUrl(user);

      await user.click(
        await screen.findByRole("button", { name: "Paste the list instead" })
      );

      expect(decklistBox()).toHaveFocus();
      expect(
        screen.getByRole("button", { name: "Plain Text" })
      ).toHaveAttribute("aria-pressed", "true");
    });

    it("does the same when a profile's decks are refused", async () => {
      server.use(
        http.post("/api/import/moxfield-user", () =>
          HttpResponse.json(REFUSAL, { status: 422 })
        )
      );
      const user = userEvent.setup();
      renderWithProviders(<DialogHost />);
      await user.click(screen.getByRole("button", { name: "From URL" }));
      await user.type(screen.getByLabelText("Moxfield username"), "totoro");
      await user.click(screen.getByRole("button", { name: "Load decks" }));

      await user.click(
        await screen.findByRole("button", { name: "Paste the list instead" })
      );

      expect(decklistBox()).toHaveFocus();
    });

    it("offers the paste tab for a refusal only, and drops the offer when the next try fails otherwise", async () => {
      server.use(
        http.post(
          "/api/import/url",
          () => HttpResponse.json(REFUSAL, { status: 422 }),
          { once: true }
        ),
        http.post("/api/import/url", () =>
          HttpResponse.json(DECK_NOT_FOUND, { status: 422 })
        )
      );
      const user = userEvent.setup();
      renderWithProviders(<DialogHost />);
      await importFromUrl(user);
      await screen.findByRole("button", { name: "Paste the list instead" });

      await user.click(screen.getByRole("button", { name: "Import" }));

      await screen.findByText(DECK_NOT_FOUND_TEXT);
      expect(
        screen.queryByRole("button", { name: "Paste the list instead" })
      ).not.toBeInTheDocument();
    });
  });

  // CR 100.2a: three Sol Ring leave room for one of the four the deck at that address holds.
  it("keeps the dialog open to say how many copies joined when fewer than the deck lists fit", async () => {
    useDeckStore.setState({
      decks: {
        "deck-1": aDeck({
          id: "deck-1",
          format: "legacy",
          cards: [aDeckCard({ id: "ring-row", name: "Sol Ring", quantity: 3 })],
        }),
      },
    });
    server.use(
      http.post("/api/import/url", () =>
        HttpResponse.json({
          ...FETCHED_DECK,
          cards: FETCHED_DECK.cards.map((card) => ({ ...card, quantity: 4 })),
        })
      )
    );
    // A deck the fake API does not hold takes every write, so the row's raise is saved.
    deckApi.reset();
    const user = userEvent.setup();
    renderWithProviders(<DialogHost />);

    await importFromUrl(user);
    await confirmPreview(user);

    expect(
      await screen.findByText(
        "Sol Ring: 1 of 4 added, its copy limit for Legacy is reached"
      )
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  // CR 100.2a: the deck already holds every Sol Ring the format allows.
  it("keeps the dialog open to name a card the deck refused, and does not count it", async () => {
    useDeckStore.setState({
      decks: {
        "deck-1": aDeck({
          id: "deck-1",
          format: "legacy",
          cards: [aDeckCard({ id: "ring-row", name: "Sol Ring", quantity: 4 })],
        }),
      },
    });
    const user = userEvent.setup();
    renderWithProviders(<DialogHost />);

    await importFromUrl(user);
    await confirmPreview(user);

    expect(
      await screen.findByText("Sol Ring: already at its copy limit for Legacy")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Imported “Sol Ring and friends”: 0 cards added.")
    ).toBeInTheDocument();
  });
});
