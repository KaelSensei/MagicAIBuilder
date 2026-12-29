import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyDeck } from "@/lib/deck/store-factories";
import type { ApiDeck } from "@/lib/db/deck-api";
import type { Deck } from "@/lib/deck/types";
import { aDeck } from "@/test/builders/deck";
import { emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
// The page reads the card search through TanStack Query, as the app's providers serve it.
import { renderWithProviders as render } from "@/test/render";

type SessionStatus = "loading" | "authenticated" | "unauthenticated";

const loadDecks = vi.hoisted(() => vi.fn(async () => undefined));
const createDeck = vi.hoisted(() => vi.fn(async (_name: string) => "deck-new"));
const push = vi.hoisted(() => vi.fn());
// What `useSession` and `useDeckStore` answer; each test sets its own.
const session = vi.hoisted(() => {
  const state: { status: SessionStatus; update: () => Promise<null> } = {
    status: "unauthenticated",
    update: async () => null,
  };
  return state;
});
const deckStore = vi.hoisted(() => {
  const state: { decks: Record<string, Deck>; loadError: string | null } = {
    decks: {},
    loadError: null,
  };
  return state;
});

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: null,
    status: session.status,
    update: session.update,
  }),
}));
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  useRouter: () => ({
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push,
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));
vi.mock("next-intl", async (importOriginal) => ({
  // The provider stays real: the localized router reads the locale from it.
  ...(await importOriginal<typeof import("next-intl")>()),
  useTranslations: () => (key: string) => key,
  // The empty library's import names its deck after the date.
  useFormatter: () => ({ dateTime: () => "date" }),
}));
vi.mock("@/lib/deck/store", () => ({
  useDeckStore: () => ({
    decks: deckStore.decks,
    createDeck,
    loadDecks,
    isSyncing: false,
    deleteDeck: vi.fn(),
    duplicateDeck: vi.fn(),
    loadError: deckStore.loadError,
    unlistedDeckCount: 0,
  }),
}));
vi.mock("@/hooks/useToast", () => ({
  useToastStore: () => vi.fn(),
}));
vi.mock(import("@/components/layout/Header"), () => ({ Header: () => <></> }));
vi.mock(import("@/components/layout/Footer"), () => ({ Footer: () => <></> }));
vi.mock(import("@/components/deck/DeckWizard"), () => ({
  DeckWizard: () => <></>,
}));
vi.mock(import("@/components/deck/DecksHomeControls"), () => ({
  DecksHomeControls: () => <></>,
}));
vi.mock(import("@/components/deck/DeckFolderControls"), () => ({
  DeckFolderControls: () => <></>,
}));
vi.mock(import("@/components/deck/DeckComparisonPanel"), () => ({
  DeckComparisonPanel: () => null,
}));
// The deck views and the refresh notice print markers, so a test can tell the page's states apart.
vi.mock(import("@/components/deck/HomeDeckCard"), () => ({
  HomeDeckCard: ({ deck }) => <article>{deck.name}</article>,
}));
vi.mock(import("@/components/deck/DeckListTable"), () => ({
  DeckListTable: ({ decks }) => (
    <table aria-label="deck table">
      <tbody>
        {decks.map((deck) => (
          <tr key={deck.id}>
            <td>{deck.name}</td>
          </tr>
        ))}
      </tbody>
    </table>
  ),
}));
vi.mock(import("@/components/deck/DeckListRefreshNotice"), () => ({
  DeckListRefreshNotice: ({ onRetry }) => (
    <button type="button" onClick={onRetry}>
      refresh notice
    </button>
  ),
}));
vi.mock(import("@/components/deck/GuestDeckClaimOffer"), () => ({
  GuestDeckClaimOffer: () => null,
}));

import DecksPage from "./page";

it("shows the empty deck state instead of loading forever for a signed-out visitor", () => {
  render(<DecksPage />);

  expect(screen.getByText("home.startBuilding")).toBeInTheDocument();
  expect(screen.queryByText("home.loading")).not.toBeInTheDocument();
  expect(loadDecks).not.toHaveBeenCalled();
});

/*
 * Characterization of the page's states for its split (DB-51) and the S-2
 * safety net of audit_community_pages: loading, session timeout, load
 * failure with and without decks, empty, search with no match, and the grid
 * and list views. Text renders as message keys (next-intl is stubbed).
 */
describe("DecksPage states (characterization)", () => {
  const ATRAXA = deck("deck-1", "Atraxa Superfriends", "2026-11-02T00:00:00Z");
  const KRENKO = deck("deck-2", "Krenko Goblins", "2026-11-01T00:00:00Z");

  function deck(id: string, name: string, updatedAt: string): Deck {
    return { ...createEmptyDeck(id, name), updatedAt: new Date(updatedAt) };
  }

  function signedInWith(
    decks: readonly Deck[],
    loadError: string | null = null
  ): void {
    session.status = "authenticated";
    deckStore.decks = Object.fromEntries(
      decks.map((entry) => [entry.id, entry])
    );
    deckStore.loadError = loadError;
  }

  /** The subtitle under the page title. */
  function subtitle(): string {
    return (
      screen.getByRole("heading", { level: 1, name: "home.title" })
        .nextElementSibling?.textContent ?? ""
    );
  }

  beforeEach(() => {
    session.status = "unauthenticated";
    session.update = vi.fn(async () => null);
    deckStore.decks = {};
    deckStore.loadError = null;
    loadDecks.mockReset();
    loadDecks.mockImplementation(async () => undefined);
    createDeck.mockClear();
    push.mockReset();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("offers to find similar decks once there are two to compare", async () => {
    signedInWith([ATRAXA]);
    const { unmount } = render(<DecksPage />);
    await screen.findByText("Atraxa Superfriends");
    expect(screen.queryByRole("button", { name: "open" })).toBeNull();
    unmount();

    signedInWith([ATRAXA, KRENKO]);
    render(<DecksPage />);
    expect(await screen.findByRole("button", { name: "open" })).toBeVisible();
  });

  it("shows the loading state while a signed-in player's decks load", () => {
    session.status = "authenticated";
    loadDecks.mockImplementation(() => new Promise<undefined>(() => {}));

    render(<DecksPage />);

    expect(loadDecks).toHaveBeenCalledTimes(1);
    expect(subtitle()).toBe("home.loading");
    expect(screen.queryByText("home.startBuilding")).toBeNull();
  });

  it("currently shows the session timeout after 8 s of a pending session, under an 'empty' subtitle (pinned; new follow-up, see the P1-20 PR)", () => {
    vi.useFakeTimers();
    session.status = "loading";

    render(<DecksPage />);
    expect(subtitle()).toBe("home.loading");
    act(() => {
      vi.advanceTimersByTime(8_000);
    });

    expect(
      screen.getByRole("heading", { name: "home.sessionTimeoutTitle" })
    ).toBeInTheDocument();
    expect(subtitle()).toBe("home.empty");
    expect(screen.queryByText("home.startBuilding")).toBeNull();
    expect(loadDecks).not.toHaveBeenCalled();
  });

  it("announces to a screen reader that the session request timed out", () => {
    vi.useFakeTimers();
    session.status = "loading";
    render(<DecksPage />);

    act(() => {
      vi.advanceTimersByTime(8_000);
    });

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("home.sessionTimeoutTitle");
    expect(alert).toHaveTextContent("home.sessionTimeoutDescription");
  });

  it("asks next-auth for the session again from the timeout's retry button", () => {
    vi.useFakeTimers();
    session.status = "loading";
    render(<DecksPage />);
    act(() => {
      vi.advanceTimersByTime(8_000);
    });

    fireEvent.click(screen.getByRole("button", { name: "home.retry" }));

    expect(session.update).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("heading", { name: "home.sessionTimeoutTitle" })
    ).toBeNull();
    expect(subtitle()).toBe("home.loading");
  });

  it("currently never times out again after a retry while the session stays pending (pinned; new follow-up, see the P1-20 PR)", () => {
    vi.useFakeTimers();
    session.status = "loading";
    render(<DecksPage />);
    act(() => {
      vi.advanceTimersByTime(8_000);
    });
    fireEvent.click(screen.getByRole("button", { name: "home.retry" }));

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(
      screen.queryByRole("heading", { name: "home.sessionTimeoutTitle" })
    ).toBeNull();
    expect(subtitle()).toBe("home.loading");
  });

  // The raw load error, diagnostic English text, used to show under the
  // failure message; the player now reads only the translated words (I-04).
  it("shows the translated failure message without the raw load error, and reloads from Retry", async () => {
    signedInWith([], "[fetchDecks] HTTP 500: Internal server error");

    render(<DecksPage />);

    expect(
      await screen.findByRole("heading", { name: "home.loadFailedTitle" })
    ).toBeInTheDocument();
    expect(screen.getByText("home.loadFailedDescription")).toBeInTheDocument();
    expect(screen.queryByText(/HTTP 500/)).not.toBeInTheDocument();
    expect(subtitle()).toBe("home.loadFailedSubtitle");
    expect(screen.queryByText("home.startBuilding")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "home.retry" }));
    expect(loadDecks).toHaveBeenCalledTimes(2);
  });

  // WCAG 4.1.3: a failure that replaces the list is announced, as the
  // refresh notice over cached decks already is (I-04 accessibility bundle 4).
  it("announces to a screen reader that the decks could not be listed", async () => {
    signedInWith([], "[fetchDecks] HTTP 500");

    render(<DecksPage />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("home.loadFailedTitle");
    expect(alert).toHaveTextContent("home.loadFailedDescription");
  });

  it("keeps the decks on screen with a refresh notice when a reload fails", async () => {
    signedInWith([ATRAXA], "[fetchDecks] HTTP 500");

    render(<DecksPage />);

    expect(
      await screen.findByRole("button", { name: "refresh notice" })
    ).toBeInTheDocument();
    expect(screen.getByRole("article")).toHaveTextContent(
      "Atraxa Superfriends"
    );
    expect(
      screen.queryByRole("heading", { name: "home.loadFailedTitle" })
    ).toBeNull();
  });

  it("leads to the saved decks and the precons, even with no deck yet", async () => {
    signedInWith([]);

    render(<DecksPage />);

    expect(
      (await screen.findAllByRole("link")).map((link) =>
        link.getAttribute("href")
      )
    ).toEqual(expect.arrayContaining(["/saved-decks", "/precons"]));
  });

  it("shows the empty state to a signed-in player with no deck", async () => {
    signedInWith([]);

    render(<DecksPage />);

    expect(
      await screen.findByRole("heading", { name: "home.startBuilding" })
    ).toBeInTheDocument();
    expect(subtitle()).toBe("home.empty");
  });

  it("shows the decks as cards, newest first, followed by a New Deck tile", async () => {
    signedInWith([KRENKO, ATRAXA]);

    render(<DecksPage />);

    await waitFor(() =>
      expect(
        screen.getAllByRole("article").map((card) => card.textContent)
      ).toEqual(["Atraxa Superfriends", "Krenko Goblins"])
    );
    expect(
      screen.getByRole("button", { name: "home.newDeck" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(subtitle()).toBe("home.deckCount");
  });

  it("shows the list view the player chose last time, with no New Deck tile", async () => {
    localStorage.setItem("mab-decks-view-mode", "list");
    signedInWith([KRENKO, ATRAXA]);

    render(<DecksPage />);

    const table = await screen.findByRole("table", { name: "deck table" });
    expect(table).toHaveTextContent("Atraxa SuperfriendsKrenko Goblins");
    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.queryByRole("button", { name: "home.newDeck" })).toBeNull();
  });

  it("says no deck matches when the search finds none, and keeps the search box", async () => {
    signedInWith([ATRAXA, KRENKO]);
    render(<DecksPage />);

    fireEvent.change(
      screen.getByRole("searchbox", { name: "home.searchPlaceholder" }),
      {
        target: { value: "Edgar" },
      }
    );

    expect(await screen.findByText("home.searchEmpty")).toBeInTheDocument();
    expect(screen.queryByRole("article")).toBeNull();
    expect(
      screen.getByRole("searchbox", { name: "home.searchPlaceholder" })
    ).toHaveValue("Edgar");
  });

  it("creates a new deck in the format picked and opens it", async () => {
    signedInWith([ATRAXA]);
    render(<DecksPage />);

    fireEvent.click(screen.getByRole("button", { name: "home.newDeck" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/builder/deck-new"));
    // I-42 slice 1: the call carries the format picked on the page.
    expect(createDeck).toHaveBeenCalledWith("home.newDeckName", {
      format: "commander",
    });
  });
});

/*
 * The card filter (I-01): the library asks `GET /api/decks/search`, served
 * here by MSW, for the owner's decks that run or leave out a card, so a deck
 * beyond the page the store loaded can show. The store holds the loaded page.
 */
describe("DecksPage card filter", () => {
  const server = setupMsw(
    http.get("*/api/decks/rules-changes", () =>
      HttpResponse.json({ announcedOn: "2026-02-09", deckCount: 0 })
    )
  );
  const LOADED_PAGE = [
    aDeck({ id: "deck-1", name: "Atraxa Superfriends" }),
    aDeck({ id: "deck-2", name: "Krenko Goblins" }),
  ];

  /** Signs the player in with the loaded page of decks in the store. */
  function signedInWithLoadedPage(): void {
    session.status = "authenticated";
    deckStore.decks = Object.fromEntries(
      LOADED_PAGE.map((entry) => [entry.id, entry])
    );
    deckStore.loadError = null;
    loadDecks.mockImplementation(async () => undefined);
  }

  /** Serves the card search with `answer`, and records each request's URL. */
  function serveSearch(answer: () => Response): URL[] {
    const asked: URL[] = [];
    server.use(
      http.get("*/api/decks/search", ({ request }) => {
        asked.push(new URL(request.url));
        return answer();
      })
    );
    return asked;
  }

  /** The search's answer when `decks` are all the decks that pass. */
  function foundDecks(decks: readonly ApiDeck[]): Response {
    return HttpResponse.json({ deckIds: decks.map((deck) => deck.id), decks });
  }

  /** Opens the card filter from the toolbar, types a card name into one of its two fields and adds it. */
  async function addCard(field: string, name: string): Promise<void> {
    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: "home.cardFilter.toggle" })
    );
    const group = screen.getByRole("group", { name: field });
    await user.type(within(group).getByRole("textbox"), name);
    await user.click(
      within(group).getByRole("button", { name: "home.cardFilter.add" })
    );
  }

  /** The names on the deck cards shown. */
  function shownDeckNames(): readonly (string | null)[] {
    return screen.queryAllByRole("article").map((card) => card.textContent);
  }

  beforeEach(() => {
    signedInWithLoadedPage();
  });

  it("shows a deck that runs the card although it was not on the loaded page", async () => {
    const asked = serveSearch(() =>
      foundDecks([emptyApiDeck("deck-31", "Edgar's Vampires")])
    );
    render(<DecksPage />);

    await addCard("home.cardFilter.includeLabel", "Sol Ring");

    await waitFor(() => expect(shownDeckNames()).toEqual(["Edgar's Vampires"]));
    expect(asked.map((url) => url.searchParams.getAll("card"))).toEqual([
      ["Sol Ring"],
    ]);
  });

  it("asks for the decks that leave the card out", async () => {
    const asked = serveSearch(() =>
      foundDecks([emptyApiDeck("deck-2", "Krenko Goblins")])
    );
    render(<DecksPage />);

    await addCard("home.cardFilter.excludeLabel", "Sol Ring");

    await waitFor(() => expect(shownDeckNames()).toEqual(["Krenko Goblins"]));
    expect(asked.map((url) => url.searchParams.getAll("no-card"))).toEqual([
      ["Sol Ring"],
    ]);
  });

  it("combines the card filter with the name search", async () => {
    serveSearch(() =>
      foundDecks([
        emptyApiDeck("deck-31", "Edgar's Vampires"),
        emptyApiDeck("deck-32", "Krenko Tokens"),
      ])
    );
    render(<DecksPage />);
    await addCard("home.cardFilter.includeLabel", "Sol Ring");
    await waitFor(() => expect(shownDeckNames()).toHaveLength(2));

    fireEvent.change(
      screen.getByRole("searchbox", { name: "home.searchPlaceholder" }),
      { target: { value: "Krenko" } }
    );

    expect(shownDeckNames()).toEqual(["Krenko Tokens"]);
  });

  it("names the card filter when no deck runs the card", async () => {
    serveSearch(() => foundDecks([]));
    render(<DecksPage />);

    await addCard("home.cardFilter.includeLabel", "Black Lotus");

    expect(
      await screen.findByText("home.cardFilter.searchEmpty")
    ).toBeInTheDocument();
    expect(screen.queryByText("home.searchEmpty")).toBeNull();
  });

  it("leaves the card filter open when no deck runs the card, so the player can take the card back out", async () => {
    serveSearch(() => foundDecks([]));
    render(<DecksPage />);
    await addCard("home.cardFilter.includeLabel", "Black Lotus");
    await screen.findByText("home.cardFilter.searchEmpty");

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "home.cardFilter.remove" }));

    expect(shownDeckNames()).toEqual(["Atraxa Superfriends", "Krenko Goblins"]);
    expect(
      screen.getByRole("button", { name: "home.cardFilter.toggle" })
    ).toHaveAttribute("aria-expanded", "true");
  });

  it("lists a matching deck of the library that the answer only names by its id", async () => {
    serveSearch(() =>
      HttpResponse.json({
        deckIds: ["deck-31", "deck-2"],
        decks: [emptyApiDeck("deck-31", "Edgar's Vampires")],
      })
    );
    render(<DecksPage />);

    await addCard("home.cardFilter.includeLabel", "Sol Ring");

    await waitFor(() =>
      expect([...shownDeckNames()].sort()).toEqual([
        "Edgar's Vampires",
        "Krenko Goblins",
      ])
    );
  });

  it("keeps the library on screen with a catalogue message and a retry when the search fails", async () => {
    let failing = true;
    const asked = serveSearch(() =>
      failing
        ? HttpResponse.json(
            { error: "Failed to search decks" },
            { status: 500 }
          )
        : foundDecks([emptyApiDeck("deck-31", "Edgar's Vampires")])
    );
    render(<DecksPage />);

    await addCard("home.cardFilter.includeLabel", "Sol Ring");

    expect(
      await screen.findByText("home.cardFilter.failed")
    ).toBeInTheDocument();
    expect(screen.queryByText(/500|Failed to search/)).toBeNull();
    expect(shownDeckNames()).toEqual(["Atraxa Superfriends", "Krenko Goblins"]);

    failing = false;
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "home.cardFilter.retry" }));

    await waitFor(() => expect(shownDeckNames()).toEqual(["Edgar's Vampires"]));
    expect(asked).toHaveLength(2);
  });

  it("shows the loaded library again when the last card is removed", async () => {
    serveSearch(() =>
      foundDecks([emptyApiDeck("deck-31", "Edgar's Vampires")])
    );
    render(<DecksPage />);
    await addCard("home.cardFilter.includeLabel", "Sol Ring");
    await waitFor(() => expect(shownDeckNames()).toEqual(["Edgar's Vampires"]));

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "home.cardFilter.remove" }));

    expect(shownDeckNames()).toEqual(["Atraxa Superfriends", "Krenko Goblins"]);
  });
});
