/**
 * The builder on a tablet held upright shows two panels side by side, the deck
 * and the one the player chose (I-117 requirement 3.4,
 * docs/product/specs/i117-responsive-layout.md).
 *
 * Sociable: the page, its panels, the deck store and the preference are real.
 * The guest deck lives in the browser only, so the deck API is never called;
 * MSW serves the shared Scryfall search cache. The one seam is
 * `@/i18n/navigation`, for the reason `page.test.tsx`'s header gives.
 *
 * jsdom applies no CSS, so the Tailwind classes that hide a panel are the only
 * signal here; `e2e/phone/builder-tablet.authed.spec.ts` measures the panels.
 */
import { act, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createGuestDeck,
  GUEST_DECK_ID,
  saveGuestDeck,
} from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useBuilderPanelsPreferencesStore } from "@/lib/ui/builder-panels-preferences";
import { useUIStore } from "@/lib/ui/store";
import { aDeckCard } from "@/test/builders/card";
import { setupMsw } from "@/test/msw";
import { noSearchHelp } from "@/test/no-search-help";
import { renderWithProviders, type TestLocale } from "@/test/render";
import BuilderPage from "./page";

// eslint-disable-next-line no-restricted-syntax -- the one seam left; page.test.tsx's header says why and what removes it
vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

setupMsw(
  noSearchHelp,
  http.get("/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  ),
  // The set field asks for its list once it takes the focus.
  http.get("https://api.scryfall.com/sets", () =>
    HttpResponse.json({ object: "list", has_more: false, data: [] })
  ),
  http.post("/api/combos", () => HttpResponse.json({ combos: [] })),
  http.get("/api/search/translate", () =>
    HttpResponse.json({ available: false })
  ),
  http.get("/api/meta/:slug/history", () =>
    HttpResponse.json({ report: null, snapshotCount: 0, windowDays: 90 })
  )
);

beforeEach(() => {
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useUIStore.setState(useUIStore.getInitialState(), true);
  useBuilderPanelsPreferencesStore.setState(
    useBuilderPanelsPreferencesStore.getInitialState(),
    true
  );
  // jsdom does not implement scrollTo; framer-motion calls it while measuring the panels' entry.
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function openBuilder(locale: TestLocale = "en"): Promise<UserEvent> {
  saveGuestDeck({
    ...createGuestDeck(),
    cards: [aDeckCard({ id: "sol-ring", name: "Sol Ring" })],
  });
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
        <BuilderPage />
      </PathParamsContext.Provider>
    </AppRouterContext.Provider>,
    { session: null, locale }
  );
  await screen.findByRole("heading", {
    level: 1,
    name: locale === "fr" ? "Deck invité" : "Guest Deck",
  });
  return userEvent.setup();
}

const searchField = () => screen.getByRole("textbox", { name: /search/i });

/** The names of the panels no ancestor hides with `hidingClass`. */
function panelsShown(hidingClass: string): readonly string[] {
  const marks = {
    search: screen.getByRole("button", { name: "By Set" }),
    deck: screen.getByRole("button", { name: /^Main \(/ }),
    stats: screen.getByRole("region", { name: "Deck details" }),
  };
  return Object.entries(marks).flatMap(([panel, mark]) => {
    for (let node: HTMLElement | null = mark; node; node = node.parentElement) {
      if (node.classList.contains(hidingClass)) return [];
    }
    return [panel];
  });
}

const onTablet = () => panelsShown("md:max-lg:hidden");
const onPhone = () => panelsShown("max-md:hidden");

const pair = (name: string) => screen.getByRole("button", { name });

describe("the builder's two panels on a tablet (I-117 requirement 3.4)", () => {
  it("shows the search and the deck first, and the deck and its stats once chosen", async () => {
    const user = await openBuilder();
    expect(onTablet()).toEqual(["search", "deck"]);

    await user.click(pair("Deck and stats"));

    expect(onTablet()).toEqual(["deck", "stats"]);
    expect(pair("Deck and stats")).toHaveFocus();
  });

  it("keeps the search typed while the stats took its place", async () => {
    const user = await openBuilder();
    await user.type(searchField(), "elves");

    await user.click(pair("Deck and stats"));
    await user.click(pair("Search and deck"));

    expect(searchField()).toHaveValue("elves");
  });

  it("opens the next deck on the pair last chosen", async () => {
    act(() => useBuilderPanelsPreferencesStore.getState().showBeside("stats"));

    await openBuilder();

    expect(onTablet()).toEqual(["deck", "stats"]);
  });

  it("leaves a phone on one panel, whatever the pair", async () => {
    const user = await openBuilder();
    expect(onPhone()).toEqual(["deck"]);

    await user.click(pair("Deck and stats"));

    expect(onPhone()).toEqual(["deck"]);
  });

  it("keeps the panel in use on screen when the window changes size, without changing the pair kept", async () => {
    const user = await openBuilder();
    await user.click(pair("Deck and stats"));

    // Typed with the three panels on screen, then the screen is turned.
    await user.type(searchField(), "elves");

    expect(onTablet()).toEqual(["search", "deck"]);
    expect(onPhone()).toEqual(["search"]);
    expect(useBuilderPanelsPreferencesStore.getState().beside).toBe("stats");
  });

  it("follows the pair chosen after that", async () => {
    const user = await openBuilder();
    await user.type(searchField(), "elves");

    await user.click(pair("Deck and stats"));

    expect(onTablet()).toEqual(["deck", "stats"]);
    expect(onPhone()).toEqual(["stats"]);
  });

  // The field was focused while its panel was hidden, which does nothing.
  it.each(["Name", "By Set", "By Color"])(
    "brings the %s search back on a tablet and on a phone when the player presses /",
    async (tab) => {
      const user = await openBuilder();
      await user.click(
        within(screen.getByRole("group", { name: "Search mode" })).getByRole(
          "button",
          { name: tab }
        )
      );
      await user.click(pair("Deck and stats"));
      await user.click(screen.getByRole("button", { name: "Deck" }));
      expect(onTablet()).toEqual(["deck", "stats"]);
      expect(onPhone()).toEqual(["deck"]);

      await user.keyboard("/");

      expect(onTablet()).toEqual(["search", "deck"]);
      expect(onPhone()).toEqual(["search"]);
      const field = document.activeElement;
      expect(field?.tagName).toBe("INPUT");
      expect(field).toHaveValue("");
      expect(useBuilderPanelsPreferencesStore.getState().beside).toBe("stats");
    }
  );

  it("names the control and its pairs in French, and says which one is shown", async () => {
    await openBuilder("fr");

    const control = screen.getByRole("group", { name: "Panneaux affichés" });
    const pairs = within(control).getAllByRole("button");
    expect(pairs.map((button) => button.textContent)).toEqual([
      "Recherche et deck",
      "Deck et stats",
    ]);
    expect(within(control).getByRole("button", { pressed: true })).toBe(
      pairs[0]
    );
  });
});
