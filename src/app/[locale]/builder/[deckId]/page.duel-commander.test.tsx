/**
 * The builder of a Duel Commander deck (I-42 slice 3): it is a commander format whose committee
 * bans 26 cards "as commander only" (https://www.duelcommander.org/banlist/, list of 2026-11-30,
 * read 2026-12-24). The commander search leaves them out, and a card of the deck list that is one
 * of them stays in the list when the player promotes it.
 *
 * Sociable: the page, the deck store and every panel are real. The guest deck lives in the browser,
 * so the deck API is never called; MSW serves the search cache and Scryfall. The one seam is
 * `@/i18n/navigation`, for the reason `page.test.tsx`'s header gives.
 */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createGuestDeck,
  GUEST_DECK_ID,
  saveGuestDeck,
} from "@/lib/deck/guest-deck";
import type { DeckFormat } from "@/lib/deck/formats";
import { TYMNA } from "@/lib/deck/fixtures/partner-cards";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { useUIStore } from "@/lib/ui/store";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { scryfallStandInHandlers } from "@/test/scryfall-stand-in";
import BuilderPage from "./page";

// eslint-disable-next-line no-restricted-syntax -- the one seam left; page.test.tsx's header says why and what removes it
vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

/** The limit of a test that renders the whole page, under the coverage run in CI (see `page.test.tsx`). */
const PAGE_TEST_TIMEOUT_MS = 30_000;

const LUMRA_NAME = "Lumra, Bellow of the Woods";
const LUMRA = aDeckCard({
  id: "row-lumra",
  name: LUMRA_NAME,
  typeLine: "Legendary Creature — Elemental Bear",
  colorIdentity: ["G"],
  category: "creature",
});

/** The `query` of every search-cache read the page sent, in order. */
let searched: string[] = [];

setupMsw(
  http.get("/api/cache/search", ({ request }) => {
    const query = new URL(request.url).searchParams.get("query") ?? "";
    searched.push(query);
    const data =
      query === "restricted:duel"
        ? {
            ...EMPTY_SEARCH_RESPONSE,
            total_cards: 1,
            data: [aScryfallCard({ id: "lumra", name: LUMRA_NAME })],
          }
        : EMPTY_SEARCH_RESPONSE;
    return HttpResponse.json({ hit: true, data });
  }),
  http.get("/api/search/translate", () =>
    HttpResponse.json({ available: false })
  ),
  http.get("/api/meta/:slug/history", () =>
    HttpResponse.json({ report: null, snapshotCount: 0, windowDays: 90 })
  ),
  ...scryfallStandInHandlers()
);

beforeEach(() => {
  searched = [];
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useDeckViewPreferencesStore.setState({ viewMode: "list" });
  useUIStore.setState(useUIStore.getInitialState(), true);
  // jsdom does not implement scrollTo; framer-motion calls it while measuring the panels' entry.
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});

/** Opens the builder on a guest deck of this format. */
async function openBuilder(
  format: DeckFormat,
  deck: Partial<Deck> = {}
): Promise<void> {
  saveGuestDeck({ ...createGuestDeck(), format, ...deck });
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
}

function searchFor(name: string): void {
  fireEvent.change(screen.getByPlaceholderText("Search cards…"), {
    target: { value: name },
  });
}

describe("the builder of a Duel Commander deck", () => {
  it.each([
    ["duel", "is:commander name:/Lumra/ legal:duel -restricted:duel"],
    ["commander", "is:commander name:/Lumra/"],
  ] as const)(
    "searches the commanders a %s deck may have",
    async (format, query) => {
      await openBuilder(format);

      fireEvent.click(
        screen.getByRole("button", { name: "Commander", pressed: false })
      );
      searchFor("Lumra");

      await waitFor(() => expect(searched.at(-1)).toBe(query));
    },
    PAGE_TEST_TIMEOUT_MS
  );

  it(
    "searches the partners the format takes in the command zone",
    { timeout: PAGE_TEST_TIMEOUT_MS },
    async () => {
      await openBuilder("duel", {
        commander: aDeckCard({ id: "row-tymna", ...TYMNA }),
        pairingType: "partner",
      });

      fireEvent.click(screen.getByRole("button", { name: "Partner" }));
      searchFor("Thrasios");

      await waitFor(() =>
        expect(searched.at(-1)).toMatch(
          /name:\/Thrasios\/ legal:duel -restricted:duel$/
        )
      );
    }
  );

  it(
    "keeps a card banned as commander in the list when the player promotes it",
    { timeout: PAGE_TEST_TIMEOUT_MS },
    async () => {
      await openBuilder("duel", { cards: [LUMRA] });
      await waitFor(() =>
        expect(
          useDeckStore.getState().notAsCommanderNames.has(LUMRA_NAME)
        ).toBe(true)
      );

      fireEvent.click(
        screen.getByRole("button", { name: `Set ${LUMRA_NAME} as commander` })
      );

      const deck = useDeckStore.getState().decks[GUEST_DECK_ID];
      expect(deck?.commander).toBeNull();
      expect(deck?.cards.map((card) => card.name)).toEqual([LUMRA_NAME]);
    }
  );

  it(
    "asks Scryfall for no such list in Commander",
    { timeout: PAGE_TEST_TIMEOUT_MS },
    async () => {
      await openBuilder("commander");
      await waitFor(() => expect(searched).toContain("banned:commander"));

      expect(searched.filter((query) => query.includes("restricted"))).toEqual(
        []
      );
    }
  );
});
