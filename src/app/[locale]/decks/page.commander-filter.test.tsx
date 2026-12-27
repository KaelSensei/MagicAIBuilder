/**
 * Narrowing My Decks (`/decks`) to a commander and to a last edit, and taking
 * every filter off in one press (I-01, the library filter line of 2026-11-20).
 *
 * The real page, header, deck store and deck API client run; MSW serves the
 * listing page by page, as the route does. Only the framework's router is
 * replaced, as in `page.filters.test.tsx`.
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

const DAY_MS = 24 * 60 * 60 * 1000;

/** A deck last edited that many days ago, led by those commanders. */
function listedDeck(
  name: string,
  daysAgo: number,
  commanders: readonly string[],
  overrides: Partial<ApiDeck> = {}
): ApiDeck {
  const id = `deck-${name.toLowerCase().replaceAll(" ", "-")}`;
  return {
    ...emptyApiDeck(id, name),
    updatedAt: new Date(Date.now() - daysAgo * DAY_MS).toISOString(),
    cards: commanders.map((commander, index) => ({
      ...aDeckCard({
        id: `${id}-commander-${index}`,
        name: commander,
        colorIdentity: ["R"],
      }),
      deckId: id,
      scryfallId: `${id}-printing-${index}`,
      isCommander: index === 0,
      isPartner: index === 1,
      zone: "main",
    })),
    ...overrides,
  };
}

const KRENKO = "Krenko, Mob Boss";
const TYMNA = "Tymna the Weaver";
const KRAUM = "Kraum, Ludevic's Opus";

const GOBLINS = listedDeck("Goblins", 1, [KRENKO], { targetBracket: 4 });
const PAIR = listedDeck("Pair", 20, [TYMNA, KRAUM], { folderId: "league" });
const BURN = listedDeck("Burn", 40, [], { format: "modern" });
const OLD_GOBLINS = listedDeck("Old goblins", 300, [KRENKO], {
  folderId: "league",
});
const LIBRARY = [GOBLINS, PAIR, BURN, OLD_GOBLINS];

/** The player's decks, newest edit first; a test may replace them. */
let library: readonly ApiDeck[] = LIBRARY;

setupMsw(
  // The footer asks whether release notes are new for the player (I-52).
  http.get("/api/user/whats-new-seen", () =>
    HttpResponse.json({ newVersions: [] })
  ),
  http.get("*/api/decks/rules-changes", () =>
    HttpResponse.json({ announcedOn: "2026-02-09", deckCount: 0 })
  ),
  http.get("/api/decks", ({ request }) => {
    const { searchParams } = new URL(request.url);
    const page = Number(searchParams.get("page") ?? 0);
    const limit = Number(searchParams.get("limit") ?? 20);
    return HttpResponse.json({
      decks: library.slice(page * limit, (page + 1) * limit),
      total: library.length,
      page,
      limit,
    });
  }),
  // Only Goblins runs the card the tests name.
  http.get("/api/decks/search", () => {
    const decks = [PAIR, BURN, OLD_GOBLINS];
    return HttpResponse.json({ deckIds: decks.map((deck) => deck.id), decks });
  }),
  http.get("/api/deck-folders", () =>
    HttpResponse.json({ folders: [{ id: "league", name: "League" }] })
  )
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
  library = LIBRARY;
});

/** The deck names on screen, in order. */
function shownDecks(): readonly (string | null)[] {
  return screen
    .queryAllByTestId("deck-card")
    .map((card) => within(card).getByRole("heading").textContent);
}

/** Opens the library of a signed-in player with the filter's panel open. */
async function openFilter(locale: TestLocale = "en"): Promise<UserEvent> {
  const user = userEvent.setup();
  renderWithProviders(<DecksPage />, { locale, session: PLAYER });
  await waitFor(() => expect(shownDecks()).toHaveLength(library.length));
  await user.click(
    screen.getByRole("button", { name: locale === "fr" ? "Filtrer" : "Filter" })
  );
  return user;
}

/** The choices of one of the filter's groups, as they are read out. */
function choicesOf(group: string): readonly string[] {
  return within(screen.getByRole("group", { name: group }))
    .getAllByRole("button")
    .map((choice) => choice.textContent ?? "");
}

function choice(name: string | RegExp): HTMLElement {
  return screen.getByRole("button", { name });
}

describe("the commander filter of My Decks", () => {
  it("offers each commander with its decks, a partner and the decks without one included", async () => {
    await openFilter();

    expect(
      within(screen.getByRole("group", { name: "Commander" }))
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual([
      "No commander, 1 deck",
      "Kraum, Ludevic's Opus, 1 deck",
      "Krenko, Mob Boss, 2 decks",
      "Tymna the Weaver, 1 deck",
    ]);
  });

  it("lists the decks of any pressed commander, as the partner too", async () => {
    const user = await openFilter();

    await user.click(choice(/^Krenko/));
    expect(shownDecks()).toEqual(["Goblins", "Old goblins"]);
    await user.click(choice(/^Kraum/));
    expect(shownDecks()).toEqual(["Goblins", "Pair", "Old goblins"]);
    await user.click(choice(/^Krenko/));
    expect(shownDecks()).toEqual(["Pair"]);
  });

  it("reaches the constructed decks", async () => {
    const user = await openFilter();

    await user.click(choice(/^No commander/));

    expect(shownDecks()).toEqual(["Burn"]);
  });

  it("finds one commander among 60 by typing, and its deck beyond the first page", async () => {
    library = Array.from({ length: 60 }, (_, index) => {
      const label = String(index + 1).padStart(2, "0");
      return listedDeck(`Deck ${label}`, index, [`Commander ${label}`]);
    });
    const user = await openFilter();

    await user.type(
      screen.getByRole("textbox", { name: "Find a commander" }),
      "der 58"
    );
    expect(choicesOf("Commander")).toHaveLength(1);
    await user.click(choice(/^Commander 58/));

    expect(shownDecks()).toEqual(["Deck 58"]);
  });

  it("says when no commander has the typed name, and keeps the decks without one in reach", async () => {
    library = [
      BURN,
      ...Array.from({ length: 9 }, (_, index) =>
        listedDeck(`Deck ${index}`, index, [`Commander ${index}`])
      ),
    ];
    const user = await openFilter();

    await user.type(
      screen.getByRole("textbox", { name: "Find a commander" }),
      "Zur"
    );

    expect(
      screen.getByText("None of your commanders has this name.")
    ).toBeInTheDocument();
    expect(choice("No commander, 1 deck")).toBeInTheDocument();
  });
});

describe("the last-edit filter of My Decks", () => {
  it("lists the decks of one range at a time, and a second press lifts it", async () => {
    const user = await openFilter();

    await user.click(choice("Last 7 days"));
    expect(shownDecks()).toEqual(["Goblins"]);
    await user.click(choice("Last 30 days"));
    expect(shownDecks()).toEqual(["Goblins", "Pair"]);
    await user.click(choice("Over 6 months ago"));
    expect(shownDecks()).toEqual(["Old goblins"]);
    await user.click(choice("Over 6 months ago"));
    expect(shownDecks()).toHaveLength(LIBRARY.length);
  });
});

describe("the commander and last-edit filters with the others", () => {
  it("narrow with the bracket, the search and the folder, and keep the sort", async () => {
    const user = await openFilter();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Sort decks" }),
      "updatedAt:asc"
    );

    await user.click(choice(/^Krenko/));
    expect(shownDecks()).toEqual(["Old goblins", "Goblins"]);
    await user.click(choice(/^4 /));
    expect(shownDecks()).toEqual(["Goblins"]);
    await user.click(choice(/^4 /));
    await user.type(screen.getByRole("searchbox"), "old");
    expect(shownDecks()).toEqual(["Old goblins"]);
    await user.clear(screen.getByRole("searchbox"));
    await user.click(await screen.findByRole("button", { name: "League" }));
    expect(shownDecks()).toEqual(["Old goblins"]);
    await user.click(choice("Last 7 days"));

    expect(shownDecks()).toEqual([]);
    expect(
      screen.getByText(/^No deck matches these filters\./)
    ).toBeInTheDocument();
    expect(screen.getByText("4 decks")).toBeInTheDocument();
    expect(choice(/^Filter/)).toHaveTextContent(/^Filter2$/);
  });

  it("all come off in one press, cards included, and the folder and the search stay", async () => {
    const user = await openFilter();
    expect(
      screen.queryByRole("button", { name: "Clear filters" })
    ).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "League" }));
    await user.click(choice(/^Tymna/));
    await user.click(choice("Last 30 days"));
    await user.click(choice("Red"));
    await user.type(
      screen.getByRole("textbox", { name: "Leaves out" }),
      "Sol Ring{Enter}"
    );
    expect(choice(/^Filter/)).toHaveTextContent(/^Filter4$/);

    await user.click(choice("Clear filters"));

    expect(shownDecks()).toEqual(["Pair", "Old goblins"]);
    expect(choice("Filter")).toHaveTextContent(/^Filter$/);
    expect(document.activeElement).not.toBe(document.body);
  });

  it("offers every deck again in one press when none matches", async () => {
    const user = await openFilter();
    await user.click(await screen.findByRole("button", { name: "League" }));
    await user.type(screen.getByRole("searchbox"), "Goblins");
    await user.click(choice(/^Tymna/));
    expect(shownDecks()).toEqual([]);

    await user.click(choice("Show all my decks"));

    expect(shownDecks()).toHaveLength(LIBRARY.length);
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(
      screen.getByRole("heading", { level: 1, name: "My Decks" })
    ).toHaveFocus();
  });

  it("read in French", async () => {
    const user = await openFilter("fr");

    await user.click(choice("Krenko, Mob Boss, 2 decks"));
    await user.click(choice("Plus de 6 mois"));
    expect(shownDecks()).toEqual(["Old goblins"]);
    await user.click(choice("Effacer les filtres"));

    expect(shownDecks()).toHaveLength(LIBRARY.length);
  });
});
