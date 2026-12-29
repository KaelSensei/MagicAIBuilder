/**
 * Sorting and filtering My Decks (`/decks`), driven as a player would (I-01,
 * the library filter line of 2026-11-20).
 *
 * The real page, header, deck store and deck API client run; MSW serves the
 * deck list, the folders and the card search. Only the framework's router is
 * replaced, as in `page.delete-deck.test.tsx`.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiDeck } from "@/lib/db/deck-api";
import { useDeckStore } from "@/lib/deck/store";
import { aDeckCard } from "@/test/builders/card";
import { emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";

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

/** A listed deck led by a commander of that colour identity. */
function listedDeck(
  name: string,
  identity: readonly string[],
  overrides: Partial<ApiDeck> = {}
): ApiDeck {
  const id = `deck-${name.toLowerCase()}`;
  const commander = aDeckCard({
    id: `${id}-commander`,
    name: `${name}'s commander`,
    colorIdentity: [...identity],
  });
  return {
    ...emptyApiDeck(id, name),
    cards: [
      {
        ...commander,
        deckId: id,
        scryfallId: `${id}-printing`,
        isCommander: true,
        isPartner: false,
        zone: "main",
      },
    ],
    ...overrides,
  };
}

const TALRAND = listedDeck("Talrand", ["U"], {
  targetBracket: 2,
  updatedAt: "2026-12-03T00:00:00.000Z",
});
const BRAGO = listedDeck("Brago", ["W", "U"], {
  targetBracket: 3,
  updatedAt: "2026-12-02T00:00:00.000Z",
});
const KRENKO = listedDeck("Krenko", ["R"], {
  targetBracket: 4,
  updatedAt: "2026-12-01T00:00:00.000Z",
});
const LIBRARY = [TALRAND, BRAGO, KRENKO];

const server = setupMsw(
  // The footer asks whether release notes are new for the player (I-52).
  http.get("/api/user/whats-new-seen", () =>
    HttpResponse.json({ newVersions: [] })
  ),
  http.get("*/api/decks/rules-changes", () =>
    HttpResponse.json({ announcedOn: "2026-02-09", deckCount: 0 })
  ),
  http.get("/api/decks", () =>
    HttpResponse.json({
      decks: LIBRARY,
      total: LIBRARY.length,
      page: 0,
      limit: 20,
    })
  ),
  // The card search answers the two decks with blue in their identity.
  http.get("/api/decks/search", () =>
    HttpResponse.json({
      deckIds: [TALRAND.id, BRAGO.id],
      decks: [TALRAND, BRAGO],
    })
  ),
  http.get("/api/deck-folders", () => HttpResponse.json({ folders: [] }))
);

// The store is reset before each test, not after: resetting it while the page
// is still mounted would re-render the page and send requests after the test.
beforeEach(() => {
  localStorage.clear();
  useDeckStore.setState({ decks: {}, activeDeckId: null, undoStack: [] });
});

/** The deck names on screen, in order. */
function shownDecks(): readonly (string | undefined)[] {
  return screen
    .queryAllByTestId("deck-card")
    .map((card) => within(card).getByRole("heading").textContent ?? undefined);
}

/** Opens the library of a signed-in player and waits for its decks. */
async function openLibrary(locale: TestLocale = "en") {
  const page = renderWithProviders(<DecksPage />, { locale, session: PLAYER });
  await waitFor(() => expect(shownDecks()).toHaveLength(LIBRARY.length));
  return page;
}

describe("the sort of My Decks", () => {
  it("is still the one the player chose when they come back to the page", async () => {
    const user = userEvent.setup();
    const { unmount } = await openLibrary();
    expect(shownDecks()).toEqual(["Talrand", "Brago", "Krenko"]);

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Sort decks" }),
      "Name (A–Z)"
    );
    expect(shownDecks()).toEqual(["Brago", "Krenko", "Talrand"]);
    unmount();
    await openLibrary();

    expect(screen.getByRole("combobox", { name: "Sort decks" })).toHaveValue(
      "name:asc"
    );
    expect(shownDecks()).toEqual(["Brago", "Krenko", "Talrand"]);
  });
});

it("says in words under the decks what their bracket tag means, with no hover (I-64 4.5)", async () => {
  await openLibrary();

  expect(
    screen.getByText("B1–B5: the bracket the deck aims for.")
  ).toBeVisible();
});

/** Opens the filter's panel from the toolbar and returns its button. */
async function openFilter(name: string | RegExp = /^Filter/) {
  const toggle = screen.getByRole("button", { name });
  await userEvent.click(toggle);
  return toggle;
}

/** Presses an option of one of the filter's groups. */
async function press(group: string, option: string): Promise<void> {
  await userEvent.click(
    within(screen.getByRole("group", { name: group })).getByRole("button", {
      name: option,
    })
  );
}

describe("the colour identity filter of My Decks", () => {
  it("lists the decks of exactly the chosen colours, then those including them", async () => {
    await openLibrary();
    await openFilter();

    await press("Color identity", "Blue");
    expect(shownDecks()).toEqual(["Talrand"]);

    await press("How the colors match", "Including");
    expect(shownDecks()).toEqual(["Talrand", "Brago"]);
  });
});

describe("the bracket filter of My Decks", () => {
  it("lists the decks of any chosen bracket", async () => {
    await openLibrary();
    await openFilter();

    await press("Bracket", "2 Battlecruiser");
    await press("Bracket", "4 High-Power");
    expect(shownDecks()).toEqual(["Talrand", "Krenko"]);

    await press("Bracket", "4 High-Power");
    expect(shownDecks()).toEqual(["Talrand"]);
  });
});

describe("the filters of My Decks together", () => {
  it("counts on the Filter button every condition the player set", async () => {
    await openLibrary();
    const toggle = await openFilter();

    await press("Color identity", "White");
    await press("Color identity", "Blue");
    await press("Bracket", "2 Battlecruiser");
    await press("Bracket", "3 Clash");

    expect(toggle).toHaveTextContent(/^Filter2$/);
  });

  // I-117 requirement 6.1: a phone player opens every filter from here.
  it("opens from a 44 px button on a coarse pointer", async () => {
    await openLibrary();

    expect(screen.getByRole("button", { name: "Filter" })).toHaveClass(
      "[@media(pointer:coarse)]:h-11"
    );
  });

  it("says no deck matches, and leaves the filter open to change it", async () => {
    await openLibrary();
    const toggle = await openFilter();

    await press("Color identity", "Green");

    expect(
      screen.getByText(
        "No deck matches these filters. Change them above, or clear the search, to see more decks."
      )
    ).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await press("Color identity", "Green");
    expect(shownDecks()).toEqual(["Talrand", "Brago", "Krenko"]);
  });

  it("narrows by colours, bracket, name and card at once", async () => {
    await openLibrary();
    await openFilter();
    await userEvent.type(
      within(screen.getByRole("group", { name: "Has the card" })).getByRole(
        "textbox"
      ),
      "Counterspell{Enter}"
    );
    await waitFor(() => expect(shownDecks()).toEqual(["Talrand", "Brago"]));

    await press("Color identity", "White");
    await press("How the colors match", "Including");
    expect(shownDecks()).toEqual(["Brago"]);
    await press("Color identity", "White");
    await press("Bracket", "2 Battlecruiser");
    expect(shownDecks()).toEqual(["Talrand"]);

    await userEvent.type(screen.getByRole("searchbox"), "Bra");
    expect(shownDecks()).toEqual([]);
    await press("Bracket", "2 Battlecruiser");
    expect(shownDecks()).toEqual(["Brago"]);
  });

  it("combines the filter with the folder on screen", async () => {
    server.use(
      http.get("/api/deck-folders", () =>
        HttpResponse.json({ folders: [{ id: "folder-1", name: "League" }] })
      ),
      http.get("/api/decks", () =>
        HttpResponse.json({
          decks: [TALRAND, { ...BRAGO, folderId: "folder-1" }, KRENKO],
          total: 3,
          page: 0,
          limit: 20,
        })
      )
    );
    await openLibrary();
    await openFilter();
    await press("Color identity", "Blue");
    await press("How the colors match", "Including");
    expect(shownDecks()).toEqual(["Talrand", "Brago"]);

    await userEvent.click(
      await screen.findByRole("button", { name: "League" })
    );

    expect(shownDecks()).toEqual(["Brago"]);
  });

  it("lists the decks of a deleted folder under Unfiled at once", async () => {
    let folders = [{ id: "folder-1", name: "League" }];
    server.use(
      http.get("/api/deck-folders", () => HttpResponse.json({ folders })),
      http.delete("/api/deck-folders/folder-1", () => {
        folders = [];
        return new HttpResponse(null, { status: 204 });
      }),
      http.get("/api/decks", () =>
        HttpResponse.json({
          decks: [
            TALRAND,
            { ...BRAGO, folderId: folders[0]?.id ?? null },
            KRENKO,
          ],
          total: 3,
          page: 0,
          limit: 20,
        })
      )
    );
    await openLibrary();
    await userEvent.click(
      await screen.findByRole("button", { name: "League" })
    );
    expect(shownDecks()).toEqual(["Brago"]);
    await userEvent.click(screen.getByRole("button", { name: "Organize" }));
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Folder to manage" }),
      "folder-1"
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Delete folder" })
    );
    await userEvent.click(
      within(screen.getByRole("dialog", { name: "Delete League?" })).getByRole(
        "button",
        { name: "Delete" }
      )
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Unfiled" })
    );

    await waitFor(() =>
      expect(shownDecks()).toEqual(["Talrand", "Brago", "Krenko"])
    );
  });

  it("reads in French", async () => {
    await openLibrary("fr");
    await openFilter(/^Filtrer/);

    await press("Identité de couleur", "Bleu");
    await press("Comparaison des couleurs", "Incluant");
    await press("Bracket", "3 Affrontement");

    expect(shownDecks()).toEqual(["Brago"]);
  });
});
