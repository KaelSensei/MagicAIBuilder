/**
 * The `/decks` page of a signed-in player who has no deck yet, driven as a
 * player would.
 *
 * The empty library offered one button, "Create Deck". It now offers the
 * three ways to start a deck that the toolbar and the header already offer: a
 * new deck, an import and the deck wizard (I-13 AC-13-05, design audit S11),
 * then the sample decks (I-39 requirement 4.1).
 *
 * The real page, header, deck wizard, import dialog, deck store and deck API
 * client run; MSW serves the deck list, the folders and `POST /api/decks`, and
 * records each creation. Only the framework's router is replaced, as in
 * `page.delete-deck.test.tsx`.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { importDialogCode } from "@/components/deck/ImportDialogSlot";
import { useToastStore } from "@/hooks/useToast";
import { useDeckStore } from "@/lib/deck/store";
import { CALLING_ALL_ANGELS } from "@/lib/precon/foundations-commander/calling-all-angels";
import { SCRYFALL_API } from "@/lib/scryfall/constants";
import { aScryfallCard } from "@/test/builders/scryfall";
import { emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { noPrintingRule } from "@/test/no-printing-rule";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { sampleCards } from "@/test/sample-cards";

// next-intl's router builds on these exports; only the router itself is replaced.
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  useRouter: () => ({
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

import DecksPage from "./page";

const PLAYER = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

const NEW_DECK_ID = "deck-imported";

/** The JSON bodies `POST /api/decks` received, in order. */
let creations: unknown[] = [];

const server = setupMsw(
  // The footer asks whether release notes are new for the player (I-52).
  http.get("/api/user/whats-new-seen", () =>
    HttpResponse.json({ newVersions: [] })
  ),
  noPrintingRule,
  http.get("*/api/decks/rules-changes", () =>
    HttpResponse.json({ announcedOn: "2026-02-09", deckCount: 0 })
  ),
  http.get("/api/decks", () =>
    HttpResponse.json({ decks: [], total: 0, page: 0, limit: 20 })
  ),
  http.get("/api/deck-folders", () => HttpResponse.json({ folders: [] })),
  http.post("/api/decks", async ({ request }) => {
    const body: unknown = await request.json();
    creations.push(body);
    return HttpResponse.json(emptyApiDeck(NEW_DECK_ID), { status: 201 });
  })
);

// The import dialog's code loads on demand. Loaded once here, it opens at once: a test that found
// the loading state, which has the same name, would hold a dialog about to be replaced.
beforeAll(() => importDialogCode.load());

// The store is reset before each test, not after: resetting it while the page
// is still mounted would re-render the page and send requests after the test.
beforeEach(() => {
  creations = [];
  useToastStore.setState({ toasts: [] });
  useDeckStore.setState({ decks: {}, activeDeckId: null, undoStack: [] });
});

/** Opens the library of a signed-in player who has no deck yet. */
function openEmptyLibrary(locale: TestLocale = "en"): void {
  renderWithProviders(<DecksPage />, { locale, session: PLAYER });
}

/** The text of every toast on screen, in order. */
function toastTexts(): readonly string[] {
  return useToastStore
    .getState()
    .toasts.map((toast) =>
      typeof toast.message === "string" ? toast.message : toast.message.key
    );
}

/** The empty library's panel, named by its heading. */
function emptyLibrary(name = "Start building"): Promise<HTMLElement> {
  return screen.findByRole("region", { name });
}

/** The names of the panel's actions, in order. */
function actionsOf(panel: HTMLElement): readonly (string | null)[] {
  return within(panel)
    .getAllByRole("button")
    .map((action) => action.textContent);
}

it("offers a new deck, an import and the deck wizard", async () => {
  openEmptyLibrary();

  await screen.findByRole("heading", { name: "Start building" });
  expect(
    screen.getByRole("button", { name: "Import a decklist" })
  ).toBeEnabled();
  expect(actionsOf(await emptyLibrary())).toEqual([
    "Create Deck",
    "Import a decklist",
    "Build with AI",
    "Sample: Calling All Angels",
    "Sample: Tramplesaurus Rex",
  ]);
});

it("names its actions in French, as the toolbar and the import dialog do", async () => {
  openEmptyLibrary("fr");

  expect(actionsOf(await emptyLibrary("Commencez à construire"))).toEqual([
    "Créer un deck",
    "Importer une liste de deck",
    "Construire avec l’IA",
    "Exemple : Calling All Angels",
    "Exemple : Tramplesaurus Rex",
  ]);
});

// I-39 functional requirement 4.1: the label is the button's description too,
// so a screen reader hears it with the button.
it.each([
  {
    locale: "en",
    panel: "Start building",
    action: "Build with AI",
    label:
      "Build with AI: a model proposes the list, and the app checks it against the deck rules.",
  },
  {
    locale: "fr",
    panel: "Commencez à construire",
    action: "Construire avec l’IA",
    label:
      "Construire avec l’IA : un modèle propose la liste, et l’application la vérifie selon les règles de construction.",
  },
] as const)(
  "labels the AI builder as a model's proposal checked by rules, in $locale",
  async ({ locale, panel, action, label }) => {
    openEmptyLibrary(locale);

    expect(
      within(await emptyLibrary(panel)).getByRole("button", { name: action })
    ).toHaveAccessibleDescription(label);
    expect(screen.getByText(label)).toBeInTheDocument();
  }
);

it("opens the deck wizard from Build with AI", async () => {
  const user = userEvent.setup();
  openEmptyLibrary();

  await user.click(
    within(await emptyLibrary()).getByRole("button", { name: "Build with AI" })
  );

  expect(
    await screen.findByRole("dialog", { name: "AI Deck Builder" })
  ).toBeInTheDocument();
  // The dialog has its title while the wizard's code loads (I-71 slice 7);
  // its first step is the wizard itself.
  expect(
    await screen.findByRole("heading", { name: "What's your budget?" })
  ).toBeInTheDocument();
});

// I-39 requirements 4.2 and 4.3: a new account deck, labelled a sample.
it("opens a sample as a new deck of the player's", async () => {
  server.use(
    http.post("https://api.scryfall.com/cards/collection", () =>
      HttpResponse.json({
        object: "list",
        not_found: [],
        data: sampleCards(CALLING_ALL_ANGELS),
      })
    )
  );
  const user = userEvent.setup();
  openEmptyLibrary();
  const sample = within(await emptyLibrary()).getByRole("button", {
    name: "Sample: Calling All Angels",
  });
  expect(sample).toHaveAccessibleDescription(
    "The samples are two official Foundations Commander decks we chose to start with. You get your own copy to edit."
  );

  await user.click(sample);

  await waitFor(() =>
    expect(toastTexts()).toEqual([
      "The sample Calling All Angels is open, with its 100 cards. This copy is yours to edit.",
    ])
  );
  expect(creations).toEqual([
    expect.objectContaining({
      name: "Calling All Angels (sample)",
      commanderName: "Giada, Font of Hope",
      tags: ["sample"],
    }),
  ]);
});

describe("Import a decklist", () => {
  it("shows the header's import dialog, and creates no deck before the player confirms", async () => {
    const user = userEvent.setup();
    openEmptyLibrary();

    await user.click(
      within(await emptyLibrary()).getByRole("button", {
        name: "Import a decklist",
      })
    );

    expect(
      await screen.findByRole("dialog", { name: "Import Decklist" })
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(await emptyLibrary()).toBeInTheDocument();
    expect(creations).toEqual([]);
  });

  // The format select sits above both buttons: the deck an import creates is in the format chosen.
  it.each([
    ["the empty library's button", "Import a decklist"],
    ["the header's button", "Import"],
  ])("creates the deck in the format chosen, from %s", async (_, name) => {
    server.use(
      http.post(`${SCRYFALL_API}/cards/collection`, () =>
        HttpResponse.json({
          object: "list",
          not_found: [],
          data: [aScryfallCard({ id: "sol", name: "Sol Ring" })],
        })
      ),
      // Only the deck's creation is checked here: Header.import-new-deck.test.tsx saves the cards.
      http.post(`/api/decks/${NEW_DECK_ID}/cards`, () =>
        HttpResponse.json({ error: "Not saved" }, { status: 500 })
      )
    );
    const user = userEvent.setup();
    openEmptyLibrary();
    await emptyLibrary();

    await user.selectOptions(
      screen.getByRole("combobox", { name: "New deck format" }),
      "modern"
    );
    await user.click(screen.getByRole("button", { name }));
    const dialog = within(
      await screen.findByRole("dialog", { name: "Import Decklist" })
    );
    await user.type(dialog.getByRole("textbox"), "1 Sol Ring");
    await user.click(dialog.getByRole("button", { name: "Preview decklist" }));
    await user.click(
      await dialog.findByRole("button", { name: "Import this preview" })
    );

    await waitFor(() =>
      expect(creations).toEqual([
        expect.objectContaining({
          name: expect.stringMatching(/^Imported Deck \(/),
          format: "modern",
        }),
      ])
    );
    expect(useDeckStore.getState().getActiveDeck()?.format).toBe("modern");
    expect(await dialog.findByText(/Sol Ring: /)).toBeInTheDocument();
  });

  // The panel's button is still there after a cancelled import, so focus goes
  // back to it, the button that opened the dialog (I-13 AC-13-08).
  it("gives focus back to the button pressed when the dialog closes", async () => {
    const user = userEvent.setup();
    openEmptyLibrary();
    await user.click(
      within(await emptyLibrary()).getByRole("button", {
        name: "Import a decklist",
      })
    );
    await screen.findByRole("dialog", { name: "Import Decklist" });

    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Import a decklist" })
      ).toHaveFocus()
    );
  });
});
