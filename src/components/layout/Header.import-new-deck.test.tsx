/**
 * "Import" on a page without a deck, such as the decks page: the list goes to a new deck, which
 * exists only once the player confirms the import. Creating it on the press left an empty deck
 * behind each import that was cancelled.
 *
 * Sociable: the real header, import dialog, deck store and deck client run, over the in-memory
 * deck API; MSW answers for Scryfall and for the reading of a deck's address. One seam is left,
 * `@/i18n/navigation`, for the reason `Header.import-dialog.test.tsx` gives.
 */
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { importDialogCode } from "@/components/deck/ImportDialogSlot";
import { useToastStore } from "@/hooks/useToast";
import { createGuestDeck, GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { UrlImportResult } from "@/lib/import/url-import";
import { SCRYFALL_API } from "@/lib/scryfall/constants";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers, DeckApiRefusal } from "@/test/fake-deck-client";
import { createInMemoryDeckApi } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { Header } from "./Header";
import { IDLE_HEADER_DECK_ACTIONS } from "./header-deck-actions-state";

// eslint-disable-next-line no-restricted-syntax -- the one seam left; the header says why
vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

const PLAYER = {
  user: { id: "player-1", name: "Player" },
  expires: "2099-01-01T00:00:00.000Z",
};

const ARCHIDEKT_DECK: UrlImportResult = {
  name: "Goblins",
  source: "archidekt",
  format: "modern",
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

const deckApi = createInMemoryDeckApi();
setupMsw(
  ...deckApiHandlers(deckApi),
  http.post("/api/import/url", () => HttpResponse.json(ARCHIDEKT_DECK)),
  http.post(`${SCRYFALL_API}/cards/collection`, () =>
    HttpResponse.json({
      object: "list",
      not_found: [],
      data: [
        aScryfallCard({ id: "sol", name: "Sol Ring", type_line: "Artifact" }),
      ],
    })
  )
);

const store = () => useDeckStore.getState();

/** The names of the cards the active deck shows. */
const cardsOfActiveDeck = () =>
  store()
    .getActiveDeck()
    ?.cards.map((card) => card.name);

// Loaded once here, the dialog opens at once: a test that found its loading state, which has the
// same name, would hold a dialog about to be replaced.
beforeAll(() => importDialogCode.load());

beforeEach(() => {
  deckApi.reset();
  useToastStore.setState({ toasts: [] });
});

afterEach(() => {
  // Unmount first, or the reset reaches the mounted header's store subscriptions outside `act`.
  cleanup();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

/** Presses the header's "Import" on a page without a deck. */
async function pressImport({
  session = PLAYER,
  locale,
}: {
  readonly session?: typeof PLAYER | null;
  readonly locale?: TestLocale;
} = {}) {
  const user = userEvent.setup();
  renderWithProviders(<Header />, { session, locale });
  await user.click(
    await screen.findByRole("button", {
      name: locale === "fr" ? "Importer" : "Import",
    })
  );
  return user;
}

const importDialog = (name = "Import Decklist") =>
  screen.findByRole("dialog", { name });

/** Pastes a list and previews it; returns the button that confirms the import. */
async function previewList(user: ReturnType<typeof userEvent.setup>) {
  const dialog = await importDialog();
  await user.type(within(dialog).getByRole("textbox"), "1 Sol Ring");
  await user.click(
    within(dialog).getByRole("button", { name: "Preview decklist" })
  );
  return within(dialog).findByRole("button", { name: "Import this preview" });
}

describe("Import on a page without a deck", () => {
  it("leaves no deck behind when the player cancels", async () => {
    const user = await pressImport();
    await previewList(user);
    expect(deckApi.createDeck).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(deckApi.createDeck).not.toHaveBeenCalled();
    expect(store().decks).toEqual({});
  });

  it("creates one dated deck with the cards once the player confirms", async () => {
    const user = await pressImport();

    await user.dblClick(await previewList(user));

    expect(
      await screen.findByText(/^Successfully imported/)
    ).toBeInTheDocument();
    expect(deckApi.createDeck).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^Imported Deck \(/),
      expect.anything()
    );
    expect(cardsOfActiveDeck()).toEqual(["Sol Ring"]);
  });

  it("names the new deck in the player's language", async () => {
    const user = await pressImport({ locale: "fr" });
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByRole("textbox"), "1 Sol Ring");
    await user.click(
      within(dialog).getByRole("button", { name: /Prévisualiser/ })
    );

    await user.click(
      await within(dialog).findByRole("button", {
        name: "Importer cet aperçu",
      })
    );

    await waitFor(() =>
      expect(deckApi.createDeck).toHaveBeenCalledWith(
        expect.stringMatching(/^Deck importé \(/),
        expect.anything()
      )
    );
  });

  it("leaves alone the deck opened last, and does not say the list joins it", async () => {
    useDeckStore.setState({
      activeDeckId: "old",
      decks: {
        old: aDeck({ id: "old", name: "Old brew", cards: [aDeckCard()] }),
      },
    });
    const user = await pressImport();
    const confirm = await previewList(user);
    expect(screen.queryByText(/Old brew/)).toBeNull();

    await user.click(confirm);

    await screen.findByText(/^Successfully imported/);
    expect(store().decks.old?.cards).toHaveLength(1);
    expect(cardsOfActiveDeck()).toEqual(["Sol Ring"]);
    expect(screen.queryByText(/already holds cards/)).toBeNull();
  });

  it("creates the deck in the format its address names, in one go", async () => {
    const user = await pressImport();
    const dialog = await importDialog();
    await user.click(within(dialog).getByRole("button", { name: "From URL" }));
    await user.type(
      within(dialog).getByRole("textbox", { name: /https/ }),
      "https://archidekt.com/decks/1"
    );
    await user.click(within(dialog).getByRole("button", { name: "Import" }));
    const confirm = await within(dialog).findByRole("button", {
      name: "Import this preview",
    });
    expect(deckApi.createDeck).not.toHaveBeenCalled();

    await user.click(confirm);

    await waitFor(() => expect(cardsOfActiveDeck()).toEqual(["Sol Ring"]));
    expect(deckApi.createDeck).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      expect.objectContaining({ format: "modern" })
    );
  });

  it("creates the deck in the format chosen on the page", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Header
        deckActions={{
          state: {
            ...IDLE_HEADER_DECK_ACTIONS,
            importOpen: true,
            importFormat: "modern",
          },
          onChange: vi.fn(),
        }}
      />,
      { session: PLAYER }
    );

    await user.click(await previewList(user));

    await waitFor(() =>
      expect(deckApi.createDeck).toHaveBeenCalledExactlyOnceWith(
        expect.any(String),
        expect.objectContaining({ format: "modern" })
      )
    );
  });

  it("says the deck could not be created, keeps the preview, and imports on the next try", async () => {
    deckApi.createDeck.mockRejectedValueOnce(new DeckApiRefusal(500));
    const user = await pressImport();
    await user.click(await previewList(user));

    await waitFor(() =>
      expect(useToastStore.getState().toasts).toEqual([
        expect.objectContaining({
          type: "error",
          message: "Could not create the deck. Please try again.",
        }),
      ])
    );
    await user.click(
      await screen.findByRole("button", { name: "Import this preview" })
    );

    await screen.findByText(/^Successfully imported/);
    expect(cardsOfActiveDeck()).toEqual(["Sol Ring"]);
  });

  it("adds a second list to the deck the first one created", async () => {
    const user = await pressImport();
    await user.click(await previewList(user));
    await screen.findByText(/^Successfully imported/);

    const field = screen.getByRole("textbox");
    await user.clear(field);
    await user.type(field, "1 Sol Ring");
    await user.click(screen.getByRole("button", { name: "Preview decklist" }));

    expect(await screen.findByText(/already holds cards/)).toBeInTheDocument();
    expect(deckApi.createDeck).toHaveBeenCalledTimes(1);
  });
});

describe("Import by a visitor who is not signed in", () => {
  // Told after the list is pasted, they would lose it to the sign-in page.
  it("asks them to sign in before they paste anything", async () => {
    await pressImport({ session: null });

    await waitFor(() =>
      expect(useToastStore.getState().toasts).toEqual([
        expect.objectContaining({
          type: "error",
          message: "Your session has ended. Sign in again to create a deck.",
        }),
      ])
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("imports into the guest deck this browser keeps, and names it", async () => {
    useDeckStore.setState({
      activeDeckId: GUEST_DECK_ID,
      decks: {
        [GUEST_DECK_ID]: {
          ...createGuestDeck(),
          name: "My brew",
          cards: [aDeckCard()],
        },
      },
    });
    const user = await pressImport({ session: null });

    await previewList(user);

    expect(screen.getByText(/joins “My brew”/)).toBeInTheDocument();
  });
});
