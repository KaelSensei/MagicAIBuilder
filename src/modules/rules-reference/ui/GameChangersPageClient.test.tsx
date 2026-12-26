/**
 * Characterization of the Game Changers and banlist page (master plan RR-01, audit catalog A3):
 * the safety net for RR-04 and RR-05, which split `GameChangersPageClient` into a card tile, a
 * paged-and-filtered list hook, a zoom modal and a tabs component. Every test here describes what
 * a visitor sees and does, never how the file is cut, so the split cannot change behaviour
 * unnoticed (ADR 0005, rule 6).
 *
 * Sociable: the real page, the real `useLocalizedGameChangersList` and `useLocalizedBanlistQuery`
 * hooks, the Scryfall client and the printing selector run. MSW answers the shared search cache
 * (`/api/cache/search`, always a miss here) and api.scryfall.com; any other request fails the
 * test. Next's router is replaced, since the page writes the page number to the URL through it.
 * One seam is left, `@/i18n/navigation`, for the reason the header of the builder page shell test
 * (P1-11) gives: next-intl's ESM build imports `next/navigation` without a file extension, which
 * Node cannot resolve unless Vitest inlines next-intl.
 *
 * Tests named "pins …" record today's behaviour where it looks wrong on purpose. A `fix/` pull
 * request that changes it flips the test with its own Red; the follow-ups are listed in the PR
 * body of RR-01.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse, type JsonBodyType } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameChangersPageClient } from "./GameChangersPageClient";
import { useCollectionStore } from "@/lib/collection/store";
import { clearGuestDeck, GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import type {
  ScryfallCard,
  ScryfallSearchResponse,
} from "@/lib/scryfall/types";
import {
  currentCommanderRules,
  GAME_CHANGER_CATEGORIES,
} from "@/modules/format-rules";
import { aDeck } from "@/test/builders/deck";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  createInMemoryDeckApi,
  DeckApiRefusal,
  emptyApiDeck,
} from "@/test/in-memory-deck-api";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { setupMsw } from "@/test/msw";
import {
  hydrateWithIntl,
  renderToStringWithIntl,
} from "@/test/hydrate-with-intl";
import { aTestQueryClient, renderWithProviders } from "@/test/render";
import { recordToasts } from "@/test/toast-recorder";
import { recordedToasts } from "@/test/toast-text";

const { router } = vi.hoisted(() => ({
  router: {
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  },
}));

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  useRouter: () => router,
}));

// eslint-disable-next-line no-restricted-syntax -- the one seam left; the header says why and what removes it
vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

const SCRYFALL_SEARCH = "https://api.scryfall.com/cards/search";

/** Opens the page's address with `query` after the `?`, as a link would. */
function setAddress(query: string): void {
  window.history.replaceState(null, "", `/rules/game-changers?${query}`);
}

/** The page size the component ships with (`PAGE_SIZE`). */
const PAGE_SIZE = 25;

/** One well-formed UUID per card: the shared card cache rejects any other id. */
function cardId(index: number): string {
  return `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

/** `count` cards named "`prefix` 1" … "`prefix` N", in list order. */
function numberedCards(prefix: string, count: number): readonly ScryfallCard[] {
  return Array.from({ length: count }, (_, index) =>
    aScryfallCard({
      id: cardId(index + 1),
      name: `${prefix} ${index + 1}`,
      type_line: "Artifact",
    })
  );
}

/** `count` Game Changers in no Wizards category: "Game Changer 1" … "Game Changer N". */
const gameChangers = (count: number) => numberedCards("Game Changer", count);
/** `count` banned cards: "Banned Card 1" … "Banned Card N". */
const bannedCards = (count: number) => numberedCards("Banned Card", count);

function aPage(cards: readonly ScryfallCard[]): ScryfallSearchResponse {
  return {
    object: "list",
    total_cards: cards.length,
    has_more: false,
    data: [...cards],
  };
}

const SOL_RING = aScryfallCard({
  id: cardId(901),
  name: "Sol Ring",
  type_line: "Artifact",
  image_uris: {
    grid: "https://cards.scryfall.io/normal/front/sol-ring.webp",
    display: "https://cards.scryfall.io/large/front/sol-ring.webp",
  },
});
/** A second printing of Sol Ring, as the printings search lists it. */
const SOL_RING_COMMANDER_2021 = aScryfallCard({
  id: cardId(905),
  name: "Sol Ring",
  type_line: "Artifact",
  set: "c21",
});
const SOL_RING_PRINTINGS_QUERY = '!"Sol Ring" game:paper';
const RHYSTIC_STUDY = aScryfallCard({
  id: cardId(902),
  name: "Rhystic Study",
  type_line: "Enchantment",
});
const BLACK_LOTUS = aScryfallCard({
  id: cardId(903),
  name: "Black Lotus",
  type_line: "Artifact",
});

/** What each Scryfall list query answers; a test overrides the ones it cares about. */
let answers: Map<string, ScryfallSearchResponse | number> = new Map();
/** Every `q` sent to api.scryfall.com's search, in order. */
let sentQueries: string[] = [];
/** Every `query` the browser asked the shared search cache for, in order. */
let cacheLookups: string[] = [];

function answerScryfall(request: Request): HttpResponse<JsonBodyType> {
  const url = new URL(request.url);
  const query = url.searchParams.get("q") ?? "";
  sentQueries.push(query);
  const answer = answers.get(query);
  if (answer === undefined) return HttpResponse.json(aPage([]));
  if (typeof answer === "number") {
    return HttpResponse.json(
      { object: "error", code: "failed", status: answer, details: "boom" },
      { status: answer }
    );
  }
  return HttpResponse.json(answer);
}

/** The deck API the deck store saves to, in memory, for the add-to-open-deck tests. */
const deckApi = createInMemoryDeckApi();
const toasts = recordToasts();

const server = setupMsw(
  http.get("/api/cache/search", ({ request }) => {
    cacheLookups.push(new URL(request.url).searchParams.get("query") ?? "");
    return HttpResponse.json({ hit: false, data: null });
  }),
  http.get(SCRYFALL_SEARCH, ({ request }) => answerScryfall(request)),
  ...deckApiHandlers(deckApi)
);

beforeEach(() => {
  answers = new Map([
    ["is:gamechanger", aPage([SOL_RING, RHYSTIC_STUDY])],
    ["banned:commander", aPage([BLACK_LOTUS])],
    [SOL_RING_PRINTINGS_QUERY, aPage([SOL_RING, SOL_RING_COMMANDER_2021])],
  ]);
  sentQueries = [];
  cacheLookups = [];
  setAddress("");
  router.replace.mockClear();
  // jsdom lays nothing out, so it has no scrollIntoView; the page calls it on every page change.
  Element.prototype.scrollIntoView = vi.fn();
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
  deckApi.reset();
  toasts.mockClear();
  useDeckStore.setState({
    decks: {},
    activeDeckId: null,
    undoStack: [],
    bannedNames: new Set(),
  });
});

/** What the server page hands over: the categories and announcement in force. */
const CATALOGUE = {
  categories: GAME_CHANGER_CATEGORIES,
  source: {
    announcedOn: currentCommanderRules().announcedOn,
    url: currentCommanderRules().url,
  },
};

afterEach(() => {
  vi.restoreAllMocks();
});

/** Mounts the page with `query` in the URL and waits until the Game Changers list is on screen. */
async function openPage(query = "") {
  setAddress(query);
  const user = userEvent.setup();
  const view = renderWithProviders(
    <GameChangersPageClient catalogue={CATALOGUE} />
  );
  await screen.findByText(/cards?$/);
  return { user, ...view };
}

/** The visible card tiles, in grid order, by the name each one offers to zoom. */
function visibleCardNames(): string[] {
  return screen
    .getAllByRole("button", { name: /^View / })
    .map(
      (tile) => tile.getAttribute("aria-label")?.replace(/^View /, "") ?? ""
    );
}

function pageIndicator(): HTMLElement {
  return screen.getByText(/^Page/, { selector: "span" });
}

const tab = (name: RegExp) => screen.getByRole("button", { name });
const GAME_CHANGERS_TAB = /^Game Changers/;
const BANLIST_TAB = /^Banlist/;

/** The field that filters the active list, found by the name a screen reader announces. */
const searchField = () =>
  screen.getByRole("searchbox", { name: "Search this list by card name" });

/** The classes of a tab's 2 px bar: the mark of the open list that does not rely on colour. */
const OPEN_TAB_BAR = ["border-b-2", "border-[var(--text-primary)]"];

describe("the two lists", () => {
  // The tab says which list is open, so the cards repeat no GC or Banned badge.
  it("lists the Game Changers Scryfall's is:gamechanger search returns, in Wizards' category order, under the marked tab", async () => {
    await openPage();

    // Rhystic Study is resource advantage, Sol Ring permanent fast mana.
    expect(visibleCardNames()).toEqual(["Rhystic Study", "Sol Ring"]);
    expect(screen.getByText("2 cards")).toBeInTheDocument();
    expect(tab(GAME_CHANGERS_TAB)).toHaveClass(...OPEN_TAB_BAR);
    expect(tab(BANLIST_TAB)).toHaveClass("border-transparent");
    expect(screen.queryByText("GC")).not.toBeInTheDocument();
    expect(screen.queryByText("Banned")).not.toBeInTheDocument();
  });

  it("shows each card whole, with nothing written over or under it", async () => {
    await openPage();

    const tile = screen.getByRole("button", { name: "View Sol Ring" });

    expect(within(tile).getByRole("img", { name: "Sol Ring" })).toHaveAttribute(
      "src",
      SOL_RING.image_uris?.grid
    );
    expect(tile.textContent).toBe("");
    expect(tile).toHaveClass("aspect-[63/88]");
  });

  it("asks the shared search cache first, then Scryfall, for both lists as soon as the page opens", async () => {
    await openPage();

    await waitFor(() =>
      expect(cacheLookups).toEqual(["is:gamechanger", "banned:commander"])
    );
    expect(sentQueries).toEqual(["is:gamechanger", "banned:commander"]);
  });

  it("shows each tab's card count once its list has loaded", async () => {
    await openPage();

    expect(tab(GAME_CHANGERS_TAB)).toHaveTextContent("Game Changers(2)");
    expect(tab(BANLIST_TAB)).toHaveTextContent("Banlist(1)");
  });

  it("switches to the banned:commander list on the banlist tab, and marks that tab as open", async () => {
    const { user } = await openPage();

    await user.click(tab(BANLIST_TAB));

    expect(visibleCardNames()).toEqual(["Black Lotus"]);
    expect(screen.getByText("1 card")).toBeInTheDocument();
    expect(tab(BANLIST_TAB)).toHaveClass(...OPEN_TAB_BAR);
    expect(tab(GAME_CHANGERS_TAB)).toHaveClass("border-transparent");
  });

  it("links to the Comprehensive Rules from the tab bar", async () => {
    await openPage();

    expect(
      screen.getByRole("link", { name: "Comprehensive Rules" })
    ).toHaveAttribute("href", expect.stringContaining("/rules/comprehensive"));
  });

  it("links to what each announcement changed (I-48 slice 3)", async () => {
    await openPage();

    expect(screen.getByRole("link", { name: "What changed" })).toHaveAttribute(
      "href",
      expect.stringContaining("/rules/changes")
    );
  });

  it("also asks Scryfall for French printings when the viewer reads the page in French", async () => {
    setAddress("");
    renderWithProviders(<GameChangersPageClient catalogue={CATALOGUE} />, {
      locale: "fr",
    });

    await waitFor(() =>
      expect(sentQueries).toEqual(
        expect.arrayContaining([
          "is:gamechanger",
          "is:gamechanger lang:fr",
          "banned:commander",
          "banned:commander lang:fr",
        ])
      )
    );
    await screen.findByText(/cartes?$/);
  });
});

describe("searching", () => {
  it("names the search field, so a screen reader says what it searches instead of an unnamed search box", async () => {
    await openPage();

    expect(searchField()).toBeInTheDocument();
  });

  it("names the search field in French when the viewer reads the page in French", async () => {
    renderWithProviders(<GameChangersPageClient catalogue={CATALOGUE} />, {
      locale: "fr",
    });
    await screen.findByText(/cartes?$/);

    expect(
      screen.getByRole("searchbox", {
        name: "Rechercher dans cette liste par nom de carte",
      })
    ).toBeInTheDocument();
  });

  it("keeps only the cards whose name contains the typed text, case-insensitively, and says what was searched", async () => {
    const { user } = await openPage();

    await user.type(searchField(), "rhys");

    expect(visibleCardNames()).toEqual(["Rhystic Study"]);
    expect(screen.getByText('1 card for "rhys"')).toBeInTheDocument();
  });

  it("matches the printed name too, so a French viewer can type the name shown on the card", async () => {
    answers.set(
      "is:gamechanger",
      aPage([
        SOL_RING,
        aScryfallCard({
          id: cardId(904),
          name: "Rhystic Study",
          printed_name: "Étude rhystique",
          lang: "fr",
        }),
      ])
    );
    const { user } = await openPage();

    await user.type(searchField(), "étude");

    expect(visibleCardNames()).toEqual(["Étude rhystique"]);
  });

  it("shows the empty message when no card matches", async () => {
    const { user } = await openPage();

    await user.type(searchField(), "nothing here");

    expect(screen.getByText("No cards found.")).toBeInTheDocument();
    expect(screen.getByText('0 cards for "nothing here"')).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^View / })).toBeNull();
  });
});

describe("pagination", () => {
  // Only the banlist is paged: the Game Changers tab shows every card under its category.
  beforeEach(() => {
    answers.set("banned:commander", aPage(bannedCards(PAGE_SIZE + 5)));
  });

  /** Opens the page with `query` in the URL, then the banlist tab, and waits for its list. */
  async function openBanlist(query = "") {
    const view = await openPage(query);
    await view.user.click(tab(BANLIST_TAB));
    await screen.findByText("30 cards");
    return view;
  }

  it("shows 25 cards per page and no pager when a list fits on one page", async () => {
    answers.set("banned:commander", aPage(bannedCards(PAGE_SIZE)));
    const { user } = await openPage();
    await user.click(tab(BANLIST_TAB));

    expect(visibleCardNames()).toHaveLength(PAGE_SIZE);
    expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull();
  });

  it("pages a longer list, 25 cards then the rest, and tells the visitor which page they are on", async () => {
    await openBanlist();

    expect(visibleCardNames()).toHaveLength(PAGE_SIZE);
    expect(visibleCardNames()[0]).toBe("Banned Card 1");
    expect(pageIndicator()).toHaveTextContent("Page 1 / 2");
    expect(screen.getByText("30 cards")).toBeInTheDocument();
  });

  it("moves to the next page and back with the pager, writing the page number to the URL without scrolling the window", async () => {
    const { user } = await openBanlist();
    router.replace.mockClear();

    await user.click(screen.getByRole("button", { name: "Next page" }));

    expect(visibleCardNames()).toEqual([
      "Banned Card 26",
      "Banned Card 27",
      "Banned Card 28",
      "Banned Card 29",
      "Banned Card 30",
    ]);
    expect(pageIndicator()).toHaveTextContent("Page 2 / 2");
    expect(router.replace).toHaveBeenLastCalledWith("?page=2", {
      scroll: false,
    });
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Previous page" }));

    expect(visibleCardNames()[0]).toBe("Banned Card 1");
    expect(router.replace).toHaveBeenLastCalledWith("?page=1", {
      scroll: false,
    });
    expect(
      screen.getByRole("button", { name: "Previous page" })
    ).toBeDisabled();
  });

  it("scrolls the page title back into view on every page change", async () => {
    const { user } = await openBanlist();
    const scrollIntoView = vi.mocked(Element.prototype.scrollIntoView);
    scrollIntoView.mockClear();

    await user.click(screen.getByRole("button", { name: "Next page" }));

    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });
  });

  it("keeps the other query parameters when it writes the page number", async () => {
    const { user } = await openBanlist("utm=newsletter");

    await user.click(screen.getByRole("button", { name: "Next page" }));

    expect(router.replace).toHaveBeenLastCalledWith("?utm=newsletter&page=2", {
      scroll: false,
    });
  });

  it("shows every Game Changer on the Game Changers tab, with no pager", async () => {
    answers.set("is:gamechanger", aPage(gameChangers(PAGE_SIZE + 5)));
    await openPage();

    expect(visibleCardNames()).toHaveLength(PAGE_SIZE + 5);
    expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull();
  });

  it("opens a ?page=2 link on the Game Changers tab, which has a single page: every card, and page=1 in the URL", async () => {
    answers.set("is:gamechanger", aPage(gameChangers(PAGE_SIZE + 5)));
    await openPage("page=2");

    expect(visibleCardNames()).toHaveLength(PAGE_SIZE + 5);
    expect(router.replace).toHaveBeenCalledWith("?page=1", { scroll: false });
  });

  it("does not scroll on the first load of a ?page=2 link", async () => {
    await openPage("page=2");

    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  it("opens the banlist on page 1 after a ?page=2 link", async () => {
    const { user } = await openPage("page=2");
    router.replace.mockClear();

    await user.click(tab(BANLIST_TAB));

    expect(visibleCardNames()[0]).toBe("Banned Card 1");
    expect(pageIndicator()).toHaveTextContent("Page 1 / 2");
    expect(router.replace).toHaveBeenCalledWith("?page=1", { scroll: false });
  });

  it("pins: a page beyond the last one lands on page 1 and the URL is rewritten to page=1", async () => {
    await openPage("page=99");

    expect(router.replace).toHaveBeenCalledWith("?page=1", { scroll: false });
  });

  it("pins: the URL is rewritten to page=1 on first load even without a page in it", async () => {
    await openPage();

    expect(router.replace).toHaveBeenCalledWith("?page=1", { scroll: false });
  });

  it("returns to page 1 when the visitor changes tab", async () => {
    const { user } = await openBanlist();
    await user.click(screen.getByRole("button", { name: "Next page" }));
    router.replace.mockClear();

    await user.click(tab(GAME_CHANGERS_TAB));
    await user.click(tab(BANLIST_TAB));

    expect(visibleCardNames()[0]).toBe("Banned Card 1");
    expect(pageIndicator()).toHaveTextContent("Page 1 / 2");
    expect(router.replace).toHaveBeenCalledWith("?page=1", { scroll: false });
  });

  it("returns to page 1 when the visitor types a search", async () => {
    const { user } = await openBanlist();
    await user.click(screen.getByRole("button", { name: "Next page" }));
    router.replace.mockClear();

    await user.type(searchField(), "Banned");

    expect(visibleCardNames()[0]).toBe("Banned Card 1");
    expect(pageIndicator()).toHaveTextContent("Page 1 / 2");
    expect(router.replace).toHaveBeenCalledWith("?page=1", { scroll: false });
  });
});

describe("the Game Changers grouped by Wizards' category", () => {
  /** A Game Changer named `name`, with its own id. */
  const aGameChanger = (name: string, index: number) =>
    aScryfallCard({ id: cardId(700 + index), name });

  beforeEach(() => {
    answers.set(
      "is:gamechanger",
      aPage(
        [
          "Mana Vault",
          "Brand New Game Changer",
          "Demonic Tutor",
          "Vampiric Tutor",
        ].map(aGameChanger)
      )
    );
  });

  /** The card names under the heading named `heading`, in grid order. */
  function cardsUnder(heading: string): string[] {
    return within(screen.getByRole("region", { name: heading }))
      .getAllByRole("button", { name: /^View / })
      .map(
        (tile) => tile.getAttribute("aria-label")?.replace(/^View /, "") ?? ""
      );
  }

  it("puts each card under its category heading, in Wizards' order, and a card in no category under Other", async () => {
    await openPage();

    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)
    ).toEqual([
      "Game Changers by category",
      "Tutors (2)",
      "Permanent fast mana (1)",
      "Other (1)",
    ]);
    expect(cardsUnder("Tutors (2)")).toEqual([
      "Demonic Tutor",
      "Vampiric Tutor",
    ]);
    expect(cardsUnder("Permanent fast mana (1)")).toEqual(["Mana Vault"]);
    expect(cardsUnder("Other (1)")).toEqual(["Brand New Game Changer"]);
    expect(screen.getByText("4 cards")).toBeInTheDocument();
  });

  it("dates the categories with a link to Wizards' announcement", async () => {
    await openPage();

    expect(
      screen.getByRole("link", {
        name: "Wizards' announcement of December 14, 2026",
      })
    ).toHaveAttribute(
      "href",
      expect.stringContaining("commander-brackets-beta-update-december-14-2026")
    );
  });

  it("keeps the grouping while the visitor searches, counting only the cards that match", async () => {
    const { user } = await openPage();

    await user.type(searchField(), "tutor");

    expect(
      screen.queryByRole("heading", { name: /^Permanent fast mana/ })
    ).toBeNull();
    expect(cardsUnder("Tutors (2)")).toEqual([
      "Demonic Tutor",
      "Vampiric Tutor",
    ]);
    expect(screen.getByText('2 cards for "tutor"')).toBeInTheDocument();
  });

  it("zooms through the cards in group order", async () => {
    const { user } = await openPage();
    await user.click(
      screen.getByRole("button", { name: "View Vampiric Tutor" })
    );

    await user.keyboard("{ArrowRight}");

    expect(
      screen.getByRole("dialog", { name: "Mana Vault — zoom" })
    ).toBeInTheDocument();
    expect(screen.getByText("3 / 4")).toBeInTheDocument();
  });

  it("shows no category on the banlist tab", async () => {
    const { user } = await openPage();

    await user.click(tab(BANLIST_TAB));

    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(
      screen.queryByRole("link", { name: /^Wizards' announcement/ })
    ).toBeNull();
  });

  it("reads in French", async () => {
    const fastMana =
      GAME_CHANGER_CATEGORIES.find(({ id }) => id === "permanentFastMana")
        ?.cards ?? [];
    answers.set("is:gamechanger", aPage(fastMana.map(aGameChanger)));
    renderWithProviders(<GameChangersPageClient catalogue={CATALOGUE} />, {
      locale: "fr",
    });

    expect(
      await screen.findByRole("heading", { name: "Mana rapide permanent (12)" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "Annonce de Wizards du 14 décembre 2026",
      })
    ).toBeInTheDocument();
  });
});

describe("the card zoom", () => {
  it("opens a zoom of the clicked card, with its display-size image, name, type and position in the grouped list", async () => {
    const { user } = await openPage();
    const tile = screen.getByRole("button", { name: "View Sol Ring" });
    expect(within(tile).getByRole("img", { name: "Sol Ring" })).toHaveAttribute(
      "src",
      "https://cards.scryfall.io/normal/front/sol-ring.webp"
    );

    await user.click(tile);

    const zoom = screen.getByRole("dialog", { name: "Sol Ring — zoom" });
    expect(within(zoom).getByRole("img", { name: "Sol Ring" })).toHaveAttribute(
      "src",
      "https://cards.scryfall.io/large/front/sol-ring.webp"
    );
    expect(within(zoom).getByText("Artifact")).toBeInTheDocument();
    expect(within(zoom).getByText("2 / 2")).toBeInTheDocument();
  });

  it("steps through the cards in category order with the arrow keys and the side buttons, stopping at both ends", async () => {
    const { user } = await openPage();
    await user.click(
      screen.getByRole("button", { name: "View Rhystic Study" })
    );

    expect(screen.queryByRole("button", { name: "Previous card" })).toBeNull();
    await user.keyboard("{ArrowRight}");
    expect(
      screen.getByRole("dialog", { name: "Sol Ring — zoom" })
    ).toBeInTheDocument();
    expect(screen.getByText("2 / 2")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next card" })).toBeNull();

    await user.keyboard("{ArrowRight}");
    expect(
      screen.getByRole("dialog", { name: "Sol Ring — zoom" })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Previous card" }));
    expect(
      screen.getByRole("dialog", { name: "Rhystic Study — zoom" })
    ).toBeInTheDocument();
    await user.keyboard("{ArrowLeft}");
    expect(
      screen.getByRole("dialog", { name: "Rhystic Study — zoom" })
    ).toBeInTheDocument();
  });

  it("closes on Escape and leaves focus on the tile that opened it", async () => {
    const { user } = await openPage();
    const tile = screen.getByRole("button", { name: "View Sol Ring" });
    await user.click(tile);

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(tile).toHaveFocus();
  });

  it("closes with the close button and gives focus back to the tile that opened it", async () => {
    const { user } = await openPage();
    const tile = screen.getByRole("button", { name: "View Sol Ring" });
    await user.click(tile);

    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(tile).toHaveFocus());
  });

  it("closes when the visitor clicks the backdrop around the card", async () => {
    const { user } = await openPage();
    await user.click(screen.getByRole("button", { name: "View Sol Ring" }));

    await user.click(screen.getByRole("button", { name: "Close preview" }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says when a card has no image instead of drawing a broken one", async () => {
    const { user } = await openPage();

    await user.click(
      screen.getByRole("button", { name: "View Rhystic Study" })
    );

    const zoom = screen.getByRole("dialog", { name: "Rhystic Study — zoom" });
    expect(within(zoom).queryByRole("img")).toBeNull();
    expect(screen.getAllByText("No image").length).toBeGreaterThan(0);
  });
});

describe("the printings modal", () => {
  it("opens from the zoom's 'View all arts', closes the zoom, and asks Scryfall for every paper printing of the card", async () => {
    const { user } = await openPage();
    await user.click(screen.getByRole("button", { name: "View Sol Ring" }));

    await user.click(screen.getByRole("button", { name: "View all arts" }));

    expect(
      screen.queryByRole("dialog", { name: "Sol Ring — zoom" })
    ).toBeNull();
    const printings = await screen.findByRole("dialog", { name: "Sol Ring" });
    await waitFor(() =>
      expect(sentQueries).toContain(SOL_RING_PRINTINGS_QUERY)
    );
    expect(
      await within(printings).findByText("2 printings available")
    ).toBeInTheDocument();
  });

  it("closes with its close button and brings the visitor back to the list with no dialog open", async () => {
    const { user } = await openPage();
    await user.click(screen.getByRole("button", { name: "View Sol Ring" }));
    await user.click(screen.getByRole("button", { name: "View all arts" }));
    const printings = await screen.findByRole("dialog", { name: "Sol Ring" });

    await user.click(within(printings).getByRole("button", { name: "Close" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(visibleCardNames()).toEqual(["Rhystic Study", "Sol Ring"]);
  });
});

describe("loading and failure", () => {
  it("shows the loading message, and no count or grid, while Scryfall has not answered", async () => {
    server.use(
      http.get(SCRYFALL_SEARCH, async () => {
        await delay("infinite");
        return HttpResponse.json(aPage([]));
      })
    );
    renderWithProviders(<GameChangersPageClient catalogue={CATALOGUE} />);

    expect(
      await screen.findByText("Loading from Scryfall…")
    ).toBeInTheDocument();
    expect(screen.queryByText(/cards?$/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^View / })).toBeNull();
  });

  it("shows the error message when Scryfall fails, and the other tab's list still loads", async () => {
    answers.set("is:gamechanger", 500);
    const user = userEvent.setup();
    renderWithProviders(<GameChangersPageClient catalogue={CATALOGUE} />);

    const failure = await screen.findByText(
      "Failed to load data from Scryfall. Please try again in a moment."
    );
    expect(
      failure.parentElement?.querySelector("[data-status='error']")
    ).not.toBeNull();
    expect(screen.queryByText(/cards?$/)).toBeNull();

    await user.click(tab(BANLIST_TAB));
    expect(await screen.findByText("1 card")).toBeInTheDocument();
    expect(visibleCardNames()).toEqual(["Black Lotus"]);
  });

  it("treats Scryfall's 404 for a query with no match as an empty list, not a failure", async () => {
    answers.set("is:gamechanger", 404);
    renderWithProviders(<GameChangersPageClient catalogue={CATALOGUE} />);

    expect(await screen.findByText("No cards found.")).toBeInTheDocument();
    expect(screen.getByText("0 cards")).toBeInTheDocument();
    expect(screen.queryByText(/Failed to load/)).toBeNull();
  });
});

describe("adding the zoomed card to the open deck", () => {
  const DECK_ID = "deck-atraxa";
  const DECK_NAME = "Atraxa Superfriends";

  // The store mirrors a held guest deck to localStorage; the next test starts without one.
  afterEach(() => {
    clearGuestDeck();
  });

  /** Opens `deck` as the builder does: held by the store, active, and saved on the server. */
  function openDeckInBuilder(overrides: Partial<Deck> = {}): void {
    const deck = aDeck({ id: DECK_ID, name: DECK_NAME, ...overrides });
    deckApi.seedDeck(emptyApiDeck(DECK_ID, DECK_NAME));
    useDeckStore.setState({
      decks: { [DECK_ID]: deck },
      activeDeckId: DECK_ID,
    });
  }

  /** The open deck's rows named `name` in the main deck, as the store holds them. */
  function mainDeckRows(name: string) {
    return (useDeckStore.getState().decks[DECK_ID]?.cards ?? []).filter(
      (card) => card.name === name && card.zone === "main"
    );
  }

  async function zoomInto(name: string) {
    const { user } = await openPage();
    await user.click(screen.getByRole("button", { name: `View ${name}` }));
    return {
      user,
      zoom: screen.getByRole("dialog", { name: `${name} — zoom` }),
    };
  }

  it("pressing Add adds Rhystic Study to the open deck's main zone and saves it", async () => {
    openDeckInBuilder();
    const { user, zoom } = await zoomInto("Rhystic Study");

    await user.click(
      within(zoom).getByRole("button", { name: `Add to ${DECK_NAME}` })
    );

    expect(
      await within(zoom).findByRole("button", { name: `Added to ${DECK_NAME}` })
    ).toBeInTheDocument();
    expect(mainDeckRows("Rhystic Study")).toHaveLength(1);
    await waitFor(() =>
      expect(deckApi.savedDeck(DECK_ID)?.cards.map((row) => row.name)).toEqual([
        "Rhystic Study",
      ])
    );
  });

  it("with no deck open in this session, shows the hint and no add button, and asks nobody to sign in", async () => {
    const { zoom } = await zoomInto("Rhystic Study");

    expect(
      within(zoom).getByText(
        "Open a deck in the builder to add cards from here."
      )
    ).toBeInTheDocument();
    expect(within(zoom).queryByRole("button", { name: /^Add/ })).toBeNull();
    expect(within(zoom).queryByText(/sign in/i)).toBeNull();
  });

  it("a press that adds nothing does not say Added: a singleton already in the deck stays one copy", async () => {
    openDeckInBuilder({
      cards: [
        aDeckCard({
          id: "row-rhystic",
          name: "Rhystic Study",
          typeLine: "Enchantment",
        }),
      ],
    });
    const { user, zoom } = await zoomInto("Rhystic Study");
    expect(within(zoom).getByText(`In ${DECK_NAME}`)).toBeInTheDocument();

    await user.click(
      within(zoom).getByRole("button", { name: `Add to ${DECK_NAME}` })
    );

    await waitFor(() =>
      expect(
        within(zoom).getByRole("button", { name: `Add to ${DECK_NAME}` })
      ).toBeEnabled()
    );
    expect(
      within(zoom).queryByRole("button", { name: `Added to ${DECK_NAME}` })
    ).toBeNull();
    expect(mainDeckRows("Rhystic Study").map((row) => row.quantity)).toEqual([
      1,
    ]);
    expect(deckApi.addCard).not.toHaveBeenCalled();
  });

  it("names the count of a basic land the open deck holds", async () => {
    const forest = aScryfallCard({
      id: cardId(904),
      name: "Forest",
      type_line: "Basic Land — Forest",
    });
    answers.set("is:gamechanger", aPage([forest]));
    openDeckInBuilder({
      cards: [
        aDeckCard({
          id: "row-forest",
          name: "Forest",
          typeLine: "Basic Land — Forest",
          quantity: 2,
        }),
      ],
    });

    const { zoom } = await zoomInto("Forest");

    expect(within(zoom).getByText(`2 in ${DECK_NAME}`)).toBeInTheDocument();
  });

  it("adds a banned card from the banlist tab, flagged banned as a search add in the editor is", async () => {
    openDeckInBuilder();
    useDeckStore.setState({ bannedNames: new Set(["Black Lotus"]) });
    const { user } = await openPage();
    await user.click(tab(BANLIST_TAB));
    await user.click(
      await screen.findByRole("button", { name: "View Black Lotus" })
    );
    const zoom = screen.getByRole("dialog", { name: "Black Lotus — zoom" });

    await user.click(
      within(zoom).getByRole("button", { name: `Add to ${DECK_NAME}` })
    );

    expect(
      await within(zoom).findByRole("button", { name: `Added to ${DECK_NAME}` })
    ).toBeInTheDocument();
    expect(mainDeckRows("Black Lotus").map((row) => row.isBanned)).toEqual([
      true,
    ]);
  });

  it("adds to the guest deck when a guest has it open, without asking the server", async () => {
    useDeckStore.setState({
      decks: {
        [GUEST_DECK_ID]: aDeck({ id: GUEST_DECK_ID, name: "Guest deck" }),
      },
      activeDeckId: GUEST_DECK_ID,
    });
    const { user, zoom } = await zoomInto("Rhystic Study");

    await user.click(
      within(zoom).getByRole("button", { name: "Add to Guest deck" })
    );

    expect(
      await within(zoom).findByRole("button", { name: "Added to Guest deck" })
    ).toBeInTheDocument();
    expect(
      useDeckStore
        .getState()
        .decks[GUEST_DECK_ID]?.cards.map((card) => card.name)
    ).toEqual(["Rhystic Study"]);
    expect(deckApi.addCard).not.toHaveBeenCalled();
  });

  it("on a failed save, shows the store's failure toast and returns the button to Add", async () => {
    openDeckInBuilder();
    deckApi.addCard.mockRejectedValueOnce(new DeckApiRefusal(500, "boom"));
    const { user, zoom } = await zoomInto("Rhystic Study");

    await user.click(
      within(zoom).getByRole("button", { name: `Add to ${DECK_NAME}` })
    );

    await waitFor(() =>
      expect(recordedToasts(toasts)).toContainEqual([
        "error",
        "Could not add card. Please retry.",
      ])
    );
    expect(
      within(zoom).getByRole("button", { name: `Add to ${DECK_NAME}` })
    ).toBeEnabled();
    expect(mainDeckRows("Rhystic Study")).toEqual([]);
  });

  it("is reached by keyboard inside the zoom and adds on Enter", async () => {
    openDeckInBuilder();
    const { user, zoom } = await zoomInto("Rhystic Study");

    await user.tab();
    await user.tab();
    const add = within(zoom).getByRole("button", {
      name: `Add to ${DECK_NAME}`,
    });
    expect(add).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(
      await within(zoom).findByRole("button", { name: `Added to ${DECK_NAME}` })
    ).toBeInTheDocument();
  });

  it("speaks French to a French reader", async () => {
    openDeckInBuilder();
    const user = userEvent.setup();
    renderWithProviders(<GameChangersPageClient catalogue={CATALOGUE} />, {
      locale: "fr",
    });
    await user.click(
      await screen.findByRole("button", { name: "Voir Rhystic Study" })
    );
    const zoom = screen.getByRole("dialog", { name: "Rhystic Study — zoom" });

    await user.click(
      within(zoom).getByRole("button", { name: `Ajouter à ${DECK_NAME}` })
    );

    expect(
      await within(zoom).findByRole("button", {
        name: `Ajoutée à ${DECK_NAME}`,
      })
    ).toBeInTheDocument();
    expect(within(zoom).getByText(`Dans ${DECK_NAME}`)).toBeInTheDocument();
  });
});

describe("the list the server put in the page", () => {
  /** What the server sends of a card: its names and images, not its rules or prices. */
  const SERVED = [
    aScryfallCard({
      id: SOL_RING.id,
      name: "Sol Ring",
      printed_name: "Anneau solaire",
      lang: "fr",
      image_uris: SOL_RING.image_uris,
    }),
  ];

  /** The tiles on the French page, by the name each one offers to zoom. */
  const frenchTiles = () =>
    screen
      .getAllByRole("button", { name: /^Voir / })
      .map((tile) => tile.getAttribute("aria-label")?.replace(/^Voir /, ""));

  const servedPage = () => (
    <QueryClientProvider client={aTestQueryClient()}>
      <GameChangersPageClient catalogue={CATALOGUE} served={SERVED} />
    </QueryClientProvider>
  );

  it("draws the cards' images in the server's HTML, the first ones asked for at once", async () => {
    const html = renderToStringWithIntl(servedPage(), { locale: "fr" });
    const { container, mismatches, unmount } = await hydrateWithIntl(
      html,
      servedPage(),
      { locale: "fr" }
    );

    expect(html).toContain(SOL_RING.image_uris?.grid);
    expect(html).toContain('loading="eager"');
    expect(mismatches).toEqual([]);
    expect(container.querySelector("main img")).toHaveAttribute(
      "fetchpriority",
      "high"
    );
    unmount();
  });

  it("asks for the first images at once and leaves the ones further down until they are near", () => {
    const many = numberedCards("Game Changer", 8).map((card) => ({
      ...card,
      image_uris: SOL_RING.image_uris,
    }));
    renderWithProviders(
      <GameChangersPageClient catalogue={CATALOGUE} served={many} />
    );

    expect(
      screen.getAllByRole("img").map((image) => image.getAttribute("loading"))
    ).toEqual([...Array(5).fill("eager"), ...Array(3).fill("lazy")]);
  });

  it("keeps the translated cards on screen until the whole translated list has arrived, never the English one in between", async () => {
    let releaseFrench = () => {};
    const french = new Promise<void>((resolve) => {
      releaseFrench = resolve;
    });
    server.use(
      http.get(SCRYFALL_SEARCH, async ({ request }) => {
        const query = new URL(request.url).searchParams.get("q") ?? "";
        sentQueries.push(query);
        if (!query.includes("lang:fr"))
          return HttpResponse.json(aPage([SOL_RING, RHYSTIC_STUDY]));
        await french;
        return HttpResponse.json(
          aPage([{ ...SOL_RING, printed_name: "Anneau solaire", lang: "fr" }])
        );
      })
    );
    renderWithProviders(
      <GameChangersPageClient catalogue={CATALOGUE} served={SERVED} />,
      { locale: "fr" }
    );
    await waitFor(() => expect(sentQueries).toContain("is:gamechanger"));
    await delay(50);
    expect(frenchTiles()).toEqual(["Anneau solaire"]);

    releaseFrench();

    await waitFor(() =>
      expect(frenchTiles()).toEqual(["Rhystic Study", "Anneau solaire"])
    );
  });

  it("keeps showing the cards when the browser cannot load the whole list", async () => {
    server.use(
      http.get(SCRYFALL_SEARCH, () => HttpResponse.json({}, { status: 500 }))
    );
    const { queryClient } = renderWithProviders(
      <GameChangersPageClient catalogue={CATALOGUE} served={SERVED} />
    );

    await waitFor(() =>
      expect(
        queryClient.getQueryState(["scryfall", "game-changers"])?.status
      ).toBe("error")
    );

    expect(screen.getByRole("img", { name: "Anneau solaire" })).toBeVisible();
    expect(screen.getByText("1 card")).toBeInTheDocument();
  });

  it("offers to add the zoomed card to the open deck only once the whole card has arrived", async () => {
    let releaseList = () => {};
    const list = new Promise<void>((resolve) => {
      releaseList = resolve;
    });
    server.use(
      http.get(SCRYFALL_SEARCH, async () => {
        await list;
        return HttpResponse.json(aPage([SOL_RING]));
      })
    );
    const user = userEvent.setup();
    renderWithProviders(
      <GameChangersPageClient catalogue={CATALOGUE} served={SERVED} />
    );
    await user.click(
      screen.getByRole("button", { name: "View Anneau solaire" })
    );
    const addToDeck = "Open a deck in the builder to add cards from here.";
    expect(screen.getByRole("dialog")).not.toHaveTextContent(addToDeck);

    releaseList();

    await waitFor(() =>
      expect(screen.getByRole("dialog")).toHaveTextContent(addToDeck)
    );
    expect(
      screen.getByRole("dialog", { name: "Sol Ring — zoom" })
    ).toBeVisible();
  });
});
