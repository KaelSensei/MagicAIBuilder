/**
 * My Decks (`/decks`) for a player whose library is longer than one page of
 * the listing: every deck is reached, and the search, the filters, the sort
 * and the count read the whole library (I-01, the library filter line).
 *
 * The real page, header, deck store and deck API client run; MSW serves the
 * listing page by page, as the route does. Only the framework's router is
 * replaced, as in `page.delete-deck.test.tsx`.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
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

const LIBRARY_SIZE = 63;

/** `Deck 001` is the newest edit, one minute before the next number. */
function numberedDeck(
  number: number,
  overrides: Partial<ApiDeck> = {}
): ApiDeck {
  const label = String(number).padStart(3, "0");
  return {
    ...emptyApiDeck(`deck-${label}`, `Deck ${label}`),
    updatedAt: new Date(Date.UTC(2026, 11, 1, 12, -number)).toISOString(),
    ...overrides,
  };
}

/** The command-zone row of a deck led by a commander of that identity. */
function commanderRow(
  deckId: string,
  identity: readonly string[]
): ApiDeck["cards"][number] {
  return {
    ...aDeckCard({
      id: `${deckId}-commander`,
      name: "Krenko, Mob Boss",
      colorIdentity: [...identity],
    }),
    deckId,
    scryfallId: `${deckId}-printing`,
    isCommander: true,
    isPartner: false,
    zone: "main",
  };
}

/** The player's decks, newest edit first; a test may replace them. */
let library: readonly ApiDeck[] = [];

/** One page of {@link library}, as `GET /api/decks` answers it. */
function listingPage(request: Request): Response {
  const { searchParams } = new URL(request.url);
  const page = Number(searchParams.get("page") ?? 0);
  const limit = Math.min(50, Number(searchParams.get("limit") ?? 20));
  return HttpResponse.json({
    decks: library.slice(page * limit, (page + 1) * limit),
    total: library.length,
    page,
    limit,
  });
}

const server = setupMsw(
  // The footer asks whether release notes are new for the player (I-52).
  http.get("/api/user/whats-new-seen", () =>
    HttpResponse.json({ newVersions: [] })
  ),
  http.get("*/api/decks/rules-changes", () =>
    HttpResponse.json({ announcedOn: "2026-02-09", deckCount: 0 })
  ),
  http.get("/api/decks", ({ request }) => listingPage(request)),
  http.get("/api/deck-folders", () => HttpResponse.json({ folders: [] }))
);

// The store is reset before each test, not after: resetting it while the page
// is still mounted would re-render the page and send requests after the test.
beforeEach(() => {
  localStorage.clear();
  useDeckStore.setState({
    decks: {},
    activeDeckId: null,
    loadError: null,
    unlistedDeckCount: 0,
    undoStack: [],
  });
  library = Array.from({ length: LIBRARY_SIZE }, (_, index) =>
    numberedDeck(index + 1)
  );
});

/** The deck names on screen, in order. */
function shownDecks(): readonly (string | null)[] {
  return screen
    .queryAllByTestId("deck-card")
    .map((card) => within(card).getByRole("heading").textContent);
}

/** Opens the library of a signed-in player and waits for its decks. */
async function openLibrary(locale: TestLocale = "en"): Promise<void> {
  renderWithProviders(<DecksPage />, { locale, session: PLAYER });
  await waitFor(() => expect(shownDecks()).not.toHaveLength(0));
}

describe("My Decks beyond one page of the listing", () => {
  it("loads the first row's art at once, the two decks a phone shows first, and the rest of the library as the player reaches it", async () => {
    library = library.map((deck) => ({
      ...deck,
      cards: [
        {
          ...commanderRow(deck.id, ["R"]),
          artCropUri: `https://cards.scryfall.io/art/front/d/0/${deck.id}.webp`,
        },
      ],
    }));
    await openLibrary();
    await waitFor(() => expect(shownDecks()).toHaveLength(LIBRARY_SIZE));

    const art = screen.getAllByTestId("deck-art");
    expect(
      art.map((image) => [
        image.getAttribute("loading"),
        image.getAttribute("fetchpriority"),
      ])
    ).toEqual([
      ["eager", "high"],
      ["eager", "high"],
      ["eager", null],
      ["eager", null],
      ...Array.from({ length: LIBRARY_SIZE - 4 }, () => ["lazy", null]),
    ]);
  });

  it("lists every deck of a 63-deck library and counts them all", async () => {
    await openLibrary();

    expect(screen.getByText("63 decks")).toBeInTheDocument();
    expect(shownDecks()).toEqual(library.map((deck) => deck.name));
  });

  it.each([
    {
      control: "the search",
      narrow: (user: UserEvent) =>
        user.type(screen.getByRole("searchbox"), "Deck 061"),
    },
    {
      control: "the colour filter",
      narrow: async (user: UserEvent) => {
        await user.click(screen.getByRole("button", { name: "Filter" }));
        await user.click(screen.getByRole("button", { name: "Red" }));
      },
    },
    {
      control: "the bracket filter",
      narrow: async (user: UserEvent) => {
        await user.click(screen.getByRole("button", { name: "Filter" }));
        await user.click(screen.getByRole("button", { name: /^5 / }));
      },
    },
    {
      control: "the folder",
      narrow: async (user: UserEvent) =>
        user.click(await screen.findByRole("button", { name: "Tribal" })),
    },
  ])("$control finds the player's 61st deck", async ({ narrow }) => {
    server.use(
      http.get("/api/deck-folders", () =>
        HttpResponse.json({ folders: [{ id: "tribal", name: "Tribal" }] })
      )
    );
    library = library.map((deck, index) =>
      index === 60
        ? {
            ...deck,
            cards: [commanderRow(deck.id, ["R"])],
            targetBracket: 5,
            folderId: "tribal",
          }
        : deck
    );
    const user = userEvent.setup();
    await openLibrary();

    await narrow(user);

    expect(shownDecks()).toEqual(["Deck 061"]);
  });

  it("lists every deck that runs a card, beyond the 50 the search answer carries", async () => {
    const running = library.slice(0, 61);
    server.use(
      http.get("/api/decks/search", () =>
        HttpResponse.json({
          deckIds: running.map((deck) => deck.id),
          decks: running.slice(0, 50),
        })
      )
    );
    const user = userEvent.setup();
    await openLibrary();

    await user.click(screen.getByRole("button", { name: "Filter" }));
    await user.type(
      screen.getByRole("textbox", { name: "Has the card" }),
      "Sol Ring{Enter}"
    );

    await waitFor(() => expect(shownDecks()).not.toHaveLength(LIBRARY_SIZE));
    expect(shownDecks()).toEqual(running.map((deck) => deck.name));
  });

  it("sorts the whole library: the oldest edit comes first, and it is the 63rd deck", async () => {
    const user = userEvent.setup();
    await openLibrary();

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Sort decks" }),
      "updatedAt:asc"
    );

    expect(shownDecks()[0]).toBe("Deck 063");
    expect(shownDecks()).toHaveLength(LIBRARY_SIZE);
  });

  it("says how many decks are missing when a later page fails, keeps the others, and lists them all after a retry", async () => {
    let failing = true;
    server.use(
      http.get("/api/decks", ({ request }) =>
        failing && new URL(request.url).searchParams.get("page") === "1"
          ? HttpResponse.json({ error: "Failed" }, { status: 500 })
          : listingPage(request)
      )
    );
    const user = userEvent.setup();
    await openLibrary();

    expect(screen.getByText("63 decks")).toBeInTheDocument();
    expect(shownDecks()).toHaveLength(50);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "13 of your decks could not be loaded"
    );

    failing = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => expect(shownDecks()).toHaveLength(LIBRARY_SIZE));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("numbers a new deck after every deck the player owns, the missing ones included", async () => {
    const created: unknown[] = [];
    server.use(
      http.get("/api/decks", ({ request }) =>
        new URL(request.url).searchParams.get("page") === "1"
          ? HttpResponse.json({ error: "Failed" }, { status: 500 })
          : listingPage(request)
      ),
      http.post("/api/decks", async ({ request }) => {
        created.push(await request.json());
        return HttpResponse.json(emptyApiDeck("deck-new", "New Deck 64"), {
          status: 201,
        });
      })
    );
    const user = userEvent.setup();
    await openLibrary();

    // The header and the grid's last tile offer it as well; this is the page's.
    const [newDeck] = within(screen.getByRole("main")).getAllByRole("button", {
      name: "New Deck",
    });
    await user.click(newDeck);

    await waitFor(() =>
      expect(created).toEqual([
        expect.objectContaining({ name: "New Deck 64" }),
      ])
    );
  });
});
