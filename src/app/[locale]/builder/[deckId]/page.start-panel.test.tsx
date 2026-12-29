/**
 * The start panel in the empty builder, driven as a first-time visitor would
 * (I-39 functional requirements 2.1, 2.4 and 3.1 to 3.4,
 * docs/product/specs/i39-first-run-activation-and-measurement.md).
 *
 * Sociable: the page, the onboarding provider, the import dialog, the deck
 * store and the UI store are real. The guest deck lives in the browser only,
 * so the deck API is never called; MSW serves the shared Scryfall search cache
 * and the import's card lookup. The one seam is `@/i18n/navigation`, for the
 * reason `page.test.tsx`'s header gives.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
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
import { OnboardingProvider } from "@/components/onboarding/OnboardingProvider";
import {
  createGuestDeck,
  GUEST_DECK_ID,
  saveGuestDeck,
} from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useUIStore } from "@/lib/ui/store";
import { countDeckCards } from "@/lib/deck/deck-size";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { noSearchHelp } from "@/test/no-search-help";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { scryfallStandInHandlers } from "@/test/scryfall-stand-in";
import BuilderPage from "./page";

// eslint-disable-next-line no-restricted-syntax -- the one seam left; page.test.tsx's header says why and what removes it
vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

/** How long one search-result wait may take under the coverage run in CI (see `page.test.tsx`). */
const SEARCH_ROW_WAIT_MS = 10_000;
/** The limit for a test that waits for search rows (see `page.test.tsx`). */
const SEARCH_TEST_TIMEOUT_MS = 30_000;
/** How long a sample's 100 cards may take to show: over 1 s under the coverage run in CI. */
const SAMPLE_DECK_WAIT_MS = 10_000;
/** The limit for the test that opens a sample. */
const SAMPLE_TEST_TIMEOUT_MS = 30_000;

const TALRAND = aScryfallCard({
  name: "Talrand, Sky Summoner",
  type_line: "Legendary Creature — Merfolk Wizard",
  color_identity: ["U"],
});

setupMsw(
  noSearchHelp,
  http.get("/api/cache/search", ({ request }) => {
    const query = new URL(request.url).searchParams.get("query") ?? "";
    // Only the commander pick's query asks for cards that can lead a deck.
    const data = query.includes("is:commander")
      ? { ...EMPTY_SEARCH_RESPONSE, total_cards: 1, data: [TALRAND] }
      : EMPTY_SEARCH_RESPONSE;
    return HttpResponse.json({ hit: true, data });
  }),
  http.get("/api/search/translate", () =>
    HttpResponse.json({ available: false })
  ),
  http.get("/api/meta/:slug/history", () =>
    HttpResponse.json({ report: null, snapshotCount: 0, windowDays: 90 })
  ),
  http.post("/api/combos", () => HttpResponse.json({ combos: [] })),
  ...scryfallStandInHandlers()
);

// The import dialog's code loads on demand. Loaded once here, it opens at once.
beforeAll(() => importDialogCode.load());

beforeEach(() => {
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useDeckStore.setState({ searchViewMode: "list" });
  useUIStore.setState(useUIStore.getInitialState(), true);
  // jsdom does not implement scrollTo; framer-motion calls it while measuring the panels' entry.
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Renders the guest builder for a visitor, on the guest deck `saved` in this browser. */
function renderGuestBuilder(saved: Partial<Deck>, locale: TestLocale): void {
  saveGuestDeck({ ...createGuestDeck(), ...saved });
  const router = {
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  };
  renderWithProviders(
    <AppRouterContext.Provider value={router}>
      <PathParamsContext.Provider value={{ locale, deckId: GUEST_DECK_ID }}>
        <OnboardingProvider>
          <BuilderPage />
        </OnboardingProvider>
      </PathParamsContext.Provider>
    </AppRouterContext.Provider>,
    { session: null, locale }
  );
}

/** Opens the guest builder as a visitor, on the guest deck `saved` in this browser when given. */
async function openGuestBuilder(
  saved: Partial<Deck> = {},
  locale: TestLocale = "en"
): Promise<UserEvent> {
  renderGuestBuilder(saved, locale);
  await screen.findByRole("heading", {
    level: 1,
    name: locale === "fr" ? "Deck invité" : "Guest Deck",
  });
  return userEvent.setup();
}

const START_PANEL = { name: "Start this deck" };

function startPanel(): HTMLElement {
  return screen.getByRole("region", START_PANEL);
}

function expectNoStartPanel(): void {
  expect(screen.queryByRole("region", START_PANEL)).not.toBeInTheDocument();
}

/** The names of the panel's actions, in the order Tab reaches them. */
function actionNames(panel: HTMLElement): readonly (string | null)[] {
  return within(panel)
    .getAllByRole("button")
    .map(
      (action) =>
        action.getAttribute("aria-label") ??
        document.getElementById(action.getAttribute("aria-labelledby") ?? "")
          ?.textContent ??
        action.textContent
    );
}

/**
 * Whether `element` sits in a panel hidden below the `md` breakpoint. jsdom applies no CSS, so the
 * Tailwind class is the only observable signal; the E2E spec covers real visibility.
 */
function hiddenOnPhone(element: HTMLElement): boolean {
  return element.closest(".max-md\\:hidden") !== null;
}

function searchBox(): HTMLElement {
  return screen.getByRole("textbox", { name: /search/i });
}

describe("an empty builder, on a first visit", () => {
  it("shows the start panel in the deck area, opens no dialog and leaves the focus alone", async () => {
    await openGuestBuilder();

    expect(startPanel()).toBeInTheDocument();
    expect(actionNames(startPanel())).toEqual([
      "Dismiss the start panel",
      "Choose a commander",
      "Paste or import a list",
      "Sample: Calling All Angels",
      "Sample: Tramplesaurus Rex",
    ]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });

  it("speaks French to a French visitor", async () => {
    await openGuestBuilder({}, "fr");

    const panel = screen.getByRole("region", { name: "Commencer ce deck" });
    expect(actionNames(panel)).toEqual([
      "Masquer le panneau de départ",
      "Choisir un commandant",
      "Coller ou importer une liste",
      "Exemple : Calling All Angels",
      "Exemple : Tramplesaurus Rex",
    ]);
  });

  it("does not show it once dismissed, and gives the focus to the deck's name", async () => {
    const user = await openGuestBuilder();

    await user.click(
      within(startPanel()).getByRole("button", {
        name: "Dismiss the start panel",
      })
    );

    expectNoStartPanel();
    expect(screen.getByRole("button", { name: "Guest Deck" })).toHaveFocus();
  });

  it("does not show it on a deck that already holds a card", async () => {
    await openGuestBuilder({ cards: [aDeckCard({ name: "Sol Ring" })] });

    expectNoStartPanel();
  });

  it("names a guest deck nobody named in the player's language, and renames it from there", async () => {
    renderGuestBuilder({}, "fr");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Deck invité" })
    );

    expect(screen.getByDisplayValue("Deck invité")).toBeInTheDocument();
    await user.keyboard("{Enter}");
    expect(
      await screen.findByRole("button", { name: "Deck invité" })
    ).toBeInTheDocument();
    // Left as it was, the default stays the stored one, so it follows a change of language.
    expect(useDeckStore.getState().getActiveDeck()?.name).toBe("Guest Deck");
  });

  it("leaves the sideboard and considering tabs to their own lists", async () => {
    const user = await openGuestBuilder();

    await user.click(screen.getByRole("button", { name: /^Sideboard/ }));

    expectNoStartPanel();
  });
});

describe("Choose a commander", () => {
  it(
    "opens the search on a phone, focuses it, and seats the card picked there",
    { timeout: SEARCH_TEST_TIMEOUT_MS },
    async () => {
      const user = await openGuestBuilder();
      expect(hiddenOnPhone(searchBox())).toBe(true);

      await user.click(
        within(startPanel()).getByRole("button", { name: "Choose a commander" })
      );

      expect(searchBox()).toHaveFocus();
      expect(hiddenOnPhone(searchBox())).toBe(false);
      const row = (
        await screen.findAllByRole(
          "button",
          { name: /Talrand/ },
          { timeout: SEARCH_ROW_WAIT_MS }
        )
      ).find((element) => element.tagName === "BUTTON");
      expect(row).toBeDefined();
      if (row) await user.click(row);
      await waitFor(() =>
        expect(
          useDeckStore.getState().decks[GUEST_DECK_ID]?.commander?.name
        ).toBe(TALRAND.name)
      );
      expectNoStartPanel();
    }
  );

  it(
    "ends the commander search with the pick, so the next card pressed replaces nobody",
    { timeout: SEARCH_TEST_TIMEOUT_MS },
    async () => {
      const user = await openGuestBuilder();
      const commanderSearch = screen.getByRole("button", {
        name: "Commander",
      });
      await user.click(commanderSearch);
      expect(commanderSearch).toHaveAttribute("aria-pressed", "true");
      const row = async () => {
        const [found] = (
          await screen.findAllByRole(
            "button",
            { name: /Talrand/ },
            { timeout: SEARCH_ROW_WAIT_MS }
          )
        ).filter((element) => element.tagName === "BUTTON");
        if (!found) throw new Error("No search row for Talrand");
        return found;
      };

      await user.click(await row());

      await waitFor(() =>
        expect(
          useDeckStore.getState().decks[GUEST_DECK_ID]?.commander?.name
        ).toBe(TALRAND.name)
      );
      expect(commanderSearch).toHaveAttribute("aria-pressed", "false");
    }
  );

  it("leaves the By Set tab for the name search, which has the commander pick", async () => {
    const user = await openGuestBuilder();
    await user.click(
      within(screen.getByRole("group", { name: "Search mode" })).getByRole(
        "button",
        { name: "By Set" }
      )
    );

    await user.click(
      within(startPanel()).getByRole("button", { name: "Choose a commander" })
    );

    expect(
      within(screen.getByRole("group", { name: "Search mode" })).getByRole(
        "button",
        { name: "Name" }
      )
    ).toHaveAttribute("aria-pressed", "true");
    expect(searchBox()).toHaveFocus();
  });

  // CR 903.3 gives a commander to Commander decks; a Modern deck has none.
  it("offers a card search instead in a format without a commander", async () => {
    const user = await openGuestBuilder({ format: "modern" });
    expect(actionNames(startPanel())).toEqual([
      "Dismiss the start panel",
      "Search for cards",
      "Paste or import a list",
      "Sample: Calling All Angels",
      "Sample: Tramplesaurus Rex",
    ]);

    await user.click(
      within(startPanel()).getByRole("button", { name: "Search for cards" })
    );

    expect(searchBox()).toHaveFocus();
  });
});

describe("Paste or import a list", () => {
  it("previews a guest's pasted list, imports it, and goes with the focus on the deck's name", async () => {
    const user = await openGuestBuilder();

    await user.click(
      within(startPanel()).getByRole("button", {
        name: "Paste or import a list",
      })
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Import Decklist",
    });
    await user.click(within(dialog).getByRole("textbox"));
    await user.paste("Deck\n1 Sol Ring");
    await user.click(
      within(dialog).getByRole("button", { name: "Preview decklist" })
    );

    expect(
      await within(dialog).findByText(/^Preview ready/)
    ).toBeInTheDocument();
    await user.click(
      await within(dialog).findByRole("button", { name: "Import this preview" })
    );
    await within(dialog).findByText("Successfully imported 1 card.");
    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expectNoStartPanel();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Guest Deck" })).toHaveFocus()
    );
  });

  it("gives the focus back to its button when the player closes the dialog without importing", async () => {
    const user = await openGuestBuilder();
    const importList = within(startPanel()).getByRole("button", {
      name: "Paste or import a list",
    });

    await user.click(importList);
    await screen.findByRole("dialog", { name: "Import Decklist" });
    await user.keyboard("{Escape}");

    await waitFor(() => expect(importList).toHaveFocus());
    expect(startPanel()).toBeInTheDocument();
  });
});

// I-39 requirements 3.1 and 4.2, for a deck nothing has to be kept from.
describe("Sample: Tramplesaurus Rex", () => {
  it(
    "seats its commander and its 100 cards in place of the panel, with the focus on the deck's name",
    { timeout: SAMPLE_TEST_TIMEOUT_MS },
    async () => {
      const user = await openGuestBuilder();

      await user.click(
        within(startPanel()).getByRole("button", {
          name: "Sample: Tramplesaurus Rex",
        })
      );

      const name = await screen.findByRole(
        "button",
        { name: "Tramplesaurus Rex (sample)" },
        { timeout: SAMPLE_DECK_WAIT_MS }
      );
      const deck = useDeckStore.getState().decks[GUEST_DECK_ID];
      expect(deck?.commander?.name).toBe("Ghalta, Primal Hunger");
      expect(deck && countDeckCards(deck)).toBe(100);
      expectNoStartPanel();
      await waitFor(() => expect(name).toHaveFocus());
    }
  );
});

// I-39 requirement 1.2: the landing's "Import a list".
describe("arriving to import a list", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("opens the import dialog once, and drops the request from the address", async () => {
    window.history.replaceState(null, "", "/builder/guest?start=import");

    renderGuestBuilder({}, "en");

    expect(
      await screen.findByRole("dialog", { name: "Import Decklist" })
    ).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });
});
