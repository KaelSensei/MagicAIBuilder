/**
 * The builder of a deck whose format has no commander: Standard, Pioneer, Modern, Legacy, Vintage
 * and Pauper (`FORMAT_CONFIG[format].hasCommander`). CR 903.3 gives a commander to the Commander
 * variants only, so nothing on the page may ask such a deck for one, name one, or offer to pick one.
 *
 * Sociable: the page, the deck store and every panel are real. The guest deck lives in the browser
 * only, so the deck API is never called; MSW serves the shared Scryfall search cache. The one seam
 * is `@/i18n/navigation`, for the reason `page.test.tsx`'s header gives.
 */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { aiSuggestionsPanelCode } from "@/components/deck/AISuggestionsPanelSlot";
import { drawOddsPanelCode } from "@/components/deck/DrawOddsPanelSlot";
import { manaBaseCheckPanelCode } from "@/components/deck/ManaBaseCheckPanelSlot";
import type { DeckFormat } from "@/lib/deck/formats";
import {
  createGuestDeck,
  GUEST_DECK_ID,
  saveGuestDeck,
} from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { useUIStore } from "@/lib/ui/store";
import { aDeckCard } from "@/test/builders/card";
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

/** A legendary creature in the main deck: in a Commander deck its row offers to make it lead. */
const RAGAVAN = aDeckCard({
  id: "row-ragavan",
  name: "Ragavan, Nimble Pilferer",
  manaCost: "{R}",
  cmc: 1,
  typeLine: "Legendary Creature — Monkey Pirate",
  colorIdentity: ["R"],
  category: "creature",
  quantity: 4,
});

/** The `query` of every search-cache read the page sent, in order. */
let searched: string[] = [];

setupMsw(
  http.get("/api/cache/search", ({ request }) => {
    searched.push(new URL(request.url).searchParams.get("query") ?? "");
    return HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE });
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

afterEach(() => {
  vi.restoreAllMocks();
});

/** Opens the builder on a guest deck of this format, holding Ragavan. */
async function openBuilder(
  format: DeckFormat,
  deck: Partial<Deck> = {}
): Promise<void> {
  saveGuestDeck({ ...createGuestDeck(), format, cards: [RAGAVAN], ...deck });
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

/** The words an element shows or gives a screen reader by itself, without its children's. */
function ownWords(element: Element): readonly string[] {
  const text = Array.from(element.childNodes)
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent ?? "")
    .join(" ");
  const attributes = ["aria-label", "title", "placeholder", "alt"].map(
    (name) => element.getAttribute(name) ?? ""
  );
  return [text, ...attributes];
}

/**
 * Everything the page says about a commander, whichever panel or phone tab says it: the phone
 * layout is this same tree with panels hidden by CSS. The format picker lists the Commander format
 * by its name, and Commander Spellbook is the name of a site; neither speaks of this deck.
 */
function commanderWords(): readonly string[] {
  return Array.from(document.body.querySelectorAll("*"))
    .filter((element) => element.closest("select, script, style") === null)
    .flatMap(ownWords)
    .filter((words) =>
      /command|companion/i.test(words.replaceAll("Commander Spellbook", ""))
    );
}

/** Everything the page says about brackets, Game Changers or the Rule 0 talk before a game. */
function bracketWords(): readonly string[] {
  return Array.from(document.body.querySelectorAll("*"))
    .filter((element) => element.closest("select, script, style") === null)
    .flatMap(ownWords)
    .filter((words) => /bracket|game changer|rule 0/i.test(words));
}

/** Gives the deck another format through the details panel, as the player does. */
async function switchFormat(from: string, to: DeckFormat): Promise<void> {
  const user = userEvent.setup();
  await user.selectOptions(screen.getByDisplayValue(from), to);
  await user.click(await screen.findByRole("button", { name: /^Switch to / }));
  await waitFor(() =>
    expect(useDeckStore.getState().decks[GUEST_DECK_ID]?.format).toBe(to)
  );
}

describe("a deck whose format has no commander", () => {
  // The panel loads on demand: every run reads the page with it, fast machine or slow.
  beforeAll(() =>
  Promise.all([
    aiSuggestionsPanelCode.load(),
    drawOddsPanelCode.load(),
    manaBaseCheckPanelCode.load(),
  ])
);

  it.each<DeckFormat>([
    "standard",
    "pioneer",
    "modern",
    "legacy",
    "vintage",
    "pauper",
  ])(
    "says nothing of a commander in %s, but that the mana base check is for Commander",
    async (format) => {
      await openBuilder(format);

      // I-58 requirement 1.1: another format is told that the check does not model it.
      const notModelled = await screen.findByText(
        /^The mana base check models Commander only/
      );
      expect(commanderWords()).toEqual([notModelled.textContent]);
    },
    PAGE_TEST_TIMEOUT_MS
  );

  it.each<DeckFormat>(["commander", "duel", "brawl", "oathbreaker"])(
    "still asks for one, and offers to pick it, in %s",
    async (format) => {
      await openBuilder(format);

      expect(commanderWords()).toEqual(
        expect.arrayContaining([
          "Search for a commander above",
          "Commander",
          "Companion",
          "Set a commander first",
          "Set as commander",
          "Add a commander to get suggestions",
        ])
      );
    },
    PAGE_TEST_TIMEOUT_MS
  );
});

// Wizards describes the brackets and the Game Changers for Commander games only
// (https://magic.wizards.com/en/formats/commander), and Oathbreaker's committee calls them
// "exclusive to Commander" (https://oathbreakermtg.org/oathbreaker-not-utilizing-game-changers/).
// Both read 2026-12-23.
describe("the brackets of a deck", () => {
  it.each<DeckFormat>(["modern", "pauper"])(
    "are not spoken of in %s, nor is a Rule 0 talk",
    async (format) => {
      await openBuilder(format);

      expect(bracketWords()).toEqual([]);
    },
    PAGE_TEST_TIMEOUT_MS
  );

  it.each<DeckFormat>(["duel", "brawl", "oathbreaker"])(
    "are not spoken of in %s, which keeps its Rule 0 sheet",
    async (format) => {
      await openBuilder(format);

      expect(new Set(bracketWords())).toEqual(new Set(["Rule 0 sheet"]));
    },
    PAGE_TEST_TIMEOUT_MS
  );

  it(
    "are still shown in Commander",
    { timeout: PAGE_TEST_TIMEOUT_MS },
    async () => {
      await openBuilder("commander");

      expect(bracketWords()).toEqual(
        expect.arrayContaining(["Target bracket", "Rule 0 sheet"])
      );
    }
  );
});

describe("a deck switched to a format without a commander", () => {
  it(
    "ends the commander pick, and does not take it up again back in Commander",
    { timeout: PAGE_TEST_TIMEOUT_MS },
    async () => {
      await openBuilder("commander");
      fireEvent.click(
        screen.getByTitle("Filter for legendary creatures (commanders)")
      );
      await waitFor(() => expect(searched.at(-1)).toContain("is:commander"));

      await switchFormat("Commander", "modern");
      fireEvent.change(screen.getByPlaceholderText("Search cards…"), {
        target: { value: "Bolt" },
      });
      await waitFor(() =>
        expect(searched.at(-1)).toBe("name:/Bolt/ legal:modern")
      );

      await switchFormat("Modern", "commander");
      await waitFor(() =>
        expect(searched.at(-1)).toBe("name:/Bolt/ legal:commander")
      );
    }
  );
});

// Rule 906.13 (https://oathbreakermtg.org/rules/, read 2026-12-23): no companion works there.
describe("the Companion pick of an Oathbreaker deck", () => {
  const LINE = /^No companion works in Oathbreaker: .+\(rule 906\.13\)/;

  it(
    "says that no companion works there as soon as it is on",
    { timeout: PAGE_TEST_TIMEOUT_MS },
    async () => {
      await openBuilder("oathbreaker", {
        commander: aDeckCard({ id: "row-karn", name: "Karn Liberated" }),
      });
      expect(screen.queryByText(LINE)).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Companion" }));

      expect(screen.getByText(LINE)).toBeVisible();
    }
  );

  it(
    "still says how to choose one in Brawl",
    { timeout: PAGE_TEST_TIMEOUT_MS },
    async () => {
      await openBuilder("brawl", {
        commander: aDeckCard({ id: "row-karn", name: "Karn Liberated" }),
      });

      fireEvent.click(screen.getByRole("button", { name: "Companion" }));

      expect(
        screen.getByText(/^Press a Companion card to choose it/)
      ).toBeInTheDocument();
      expect(screen.queryByText(LINE)).not.toBeInTheDocument();
    }
  );
});
