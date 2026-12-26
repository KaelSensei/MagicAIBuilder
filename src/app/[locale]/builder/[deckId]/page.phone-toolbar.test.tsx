/**
 * The builder's toolbar on a phone (I-37 requirements 11.1 and 11.2): what each
 * of its buttons does to the open deck, and the one press back to the deck.
 *
 * Sociable: the page, its panels, quick add, the sheets and the deck store are
 * real. The guest deck lives in the browser only, so the deck API is never
 * called; MSW serves the shared Scryfall search cache. The one seam is
 * `@/i18n/navigation`, for the reason `page.test.tsx`'s header gives.
 *
 * jsdom applies no CSS: the title bar's buttons are on the page too, so the
 * tests press the toolbar's own. `e2e/phone/builder-toolbar.authed.spec.ts`
 * does the same on a phone's screen.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
import { builderMoreSheetCode } from "@/components/builder/BuilderMoreSheetSlot";
import { deckDisplaySheetCode } from "@/components/deck/DeckDisplaySheetSlot";
import { quickAddPaletteCode } from "@/components/search/QuickAddPaletteSlot";
import {
  createGuestDeck,
  GUEST_DECK_ID,
  saveGuestDeck,
} from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useUIStore } from "@/lib/ui/store";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import BuilderPage from "./page";

// eslint-disable-next-line no-restricted-syntax -- the one seam left; page.test.tsx's header says why and what removes it
vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

const ARCANE_SIGNET = aScryfallCard({ name: "Arcane Signet", cmc: 2 });

setupMsw(
  http.get("/api/cache/search", ({ request }) => {
    const query = new URL(request.url).searchParams.get("query") ?? "";
    const data = query.startsWith("name:/Arcane/")
      ? {
          object: "list",
          total_cards: 1,
          has_more: false,
          data: [ARCANE_SIGNET],
        }
      : EMPTY_SEARCH_RESPONSE;
    return HttpResponse.json({ hit: true, data });
  }),
  http.post("/api/combos", () => HttpResponse.json({ combos: [] })),
  http.get("/api/search/translate", () =>
    HttpResponse.json({ available: false })
  )
);

// The chunks are there, as once the page is idle.
beforeAll(async () => {
  await quickAddPaletteCode.load();
  await deckDisplaySheetCode.load();
  await builderMoreSheetCode.load();
});

beforeEach(() => {
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useUIStore.setState(useUIStore.getInitialState(), true);
  // jsdom does not implement scrollTo; framer-motion calls it while measuring the panels' entry.
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  // Nor scrollIntoView, which quick add's highlight calls.
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Opens the guest deck with Sol Ring, and answers its phone toolbar. */
async function openToolbar() {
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
      <PathParamsContext.Provider
        value={{ locale: "en", deckId: GUEST_DECK_ID }}
      >
        <BuilderPage />
      </PathParamsContext.Provider>
    </AppRouterContext.Provider>,
    { session: null }
  );
  await screen.findByRole("heading", { level: 1, name: "Guest Deck" });
  return within(screen.getByRole("group", { name: "Deck toolbar" }));
}

const cardNames = () =>
  useDeckStore.getState().decks[GUEST_DECK_ID]?.cards.map(({ name }) => name);

/** Whether a phone shows the panel that holds `mark`. */
const isOnPhone = (mark: HTMLElement) =>
  mark.closest(".max-md\\:hidden") === null;

describe("the builder's toolbar on a phone", () => {
  it("adds a card from Quick add, then undoes it", async () => {
    const toolbar = await openToolbar();
    const user = userEvent.setup();

    await user.click(toolbar.getByRole("button", { name: "Quick add" }));
    await user.type(
      await screen.findByRole("combobox", { name: "Quick add" }),
      "Arcane"
    );
    await screen.findByRole("option", { name: /Arcane Signet/ });
    await user.keyboard("{Enter}");
    await waitFor(() =>
      expect(cardNames()).toEqual(["Sol Ring", "Arcane Signet"])
    );
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(toolbar.getByRole("button", { name: "Quick add" })).toHaveFocus()
    );

    await user.click(toolbar.getByRole("button", { name: "Undo" }));

    await waitFor(() => expect(cardNames()).toEqual(["Sol Ring"]));
    expect(toolbar.getByRole("button", { name: "Undo" })).toHaveAttribute(
      "aria-disabled",
      "true"
    );
  });

  it("opens one quick add, whichever button or key asks for it", async () => {
    await openToolbar();
    const user = userEvent.setup();

    await user.keyboard("{Control>}k{/Control}");

    expect(
      await screen.findAllByRole("dialog", { name: "Quick add" })
    ).toHaveLength(1);
  });

  it("lays out the main deck from Layout, even with the Sideboard open", async () => {
    const toolbar = await openToolbar();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /^Sideboard/ }));

    await user.click(toolbar.getByRole("button", { name: "Layout" }));

    const sheet = await screen.findByRole("dialog", { name: "Deck view" });
    expect(
      within(sheet).getByRole("group", { name: "Sort by" })
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(toolbar.getByRole("button", { name: "Layout" })).toHaveFocus()
    );
    expect(screen.getByRole("button", { name: /^Main \(/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("opens the statistics from More, and one press leads back to the deck", async () => {
    const toolbar = await openToolbar();
    const user = userEvent.setup();
    const stats = screen.getByRole("region", { name: "Statistics" });
    const deck = screen.getByRole("button", { name: /^Main \(/ });
    expect([isOnPhone(stats), isOnPhone(deck)]).toEqual([false, true]);

    await user.click(toolbar.getByRole("button", { name: "More" }));
    const sheet = within(await screen.findByRole("dialog"));
    await user.click(sheet.getByRole("button", { name: "Statistics" }));

    expect(stats).toHaveFocus();
    expect([isOnPhone(stats), isOnPhone(deck)]).toEqual([true, false]);

    await user.click(toolbar.getByRole("button", { name: "Deck" }));

    expect([isOnPhone(stats), isOnPhone(deck)]).toEqual([false, true]);
  });

  it("holds in More what the title bar has no room for, and in no second menu", async () => {
    const toolbar = await openToolbar();
    const user = userEvent.setup();

    // The tablet's menu, which stays off a phone's screen.
    expect(
      isOnPhone(screen.getByRole("button", { name: "More actions" }))
    ).toBe(false);
    await user.click(toolbar.getByRole("button", { name: "More" }));

    const sheet = within(await screen.findByRole("dialog"));
    expect(sheet.getByRole("button", { name: "Bulk Edit" })).toBeVisible();
    expect(sheet.getByRole("button", { name: "Shortcuts" })).toBeVisible();
    expect(sheet.queryByRole("button", { name: "Quick add" })).toBeNull();
  });
});
