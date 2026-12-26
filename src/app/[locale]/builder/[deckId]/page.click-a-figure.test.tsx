/**
 * A press on a figure of the statistics shows its cards in the deck (I-37
 * requirements 10.2 and 10.3): the filter it sets keeps as many cards as the
 * figure says.
 *
 * Sociable: the page, its statistics, its editor and the deck store are real.
 * The guest deck lives in the browser only, so the deck API is never called;
 * MSW serves the shared Scryfall search cache. The one seam is
 * `@/i18n/navigation`, for the reason `page.test.tsx`'s header gives.
 */
import { screen, within } from "@testing-library/react";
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
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { useUIStore } from "@/lib/ui/store";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import BuilderPage from "./page";

// eslint-disable-next-line no-restricted-syntax -- the one seam left; page.test.tsx's header says why and what removes it
vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

const CRADLE_NAME = "Gaea's Cradle";

setupMsw(
  http.get("/api/cache/search", ({ request }) => {
    const query = new URL(request.url).searchParams.get("query") ?? "";
    const data = query.includes("is:gamechanger")
      ? {
          ...EMPTY_SEARCH_RESPONSE,
          total_cards: 1,
          data: [aScryfallCard({ name: CRADLE_NAME })],
        }
      : EMPTY_SEARCH_RESPONSE;
    return HttpResponse.json({ hit: true, data });
  }),
  http.post("/api/combos", () => HttpResponse.json({ combos: [] })),
  http.get("/api/search/translate", () =>
    HttpResponse.json({ available: false })
  ),
  http.get("/api/meta/:slug/history", () =>
    HttpResponse.json({ report: null, snapshotCount: 0, windowDays: 90 })
  )
);

const EZURI = aDeckCard({
  id: "ezuri",
  name: "Ezuri, Renegade Leader",
  manaCost: "{1}{G}{G}",
  cmc: 3,
  typeLine: "Legendary Creature — Elf Warrior",
  colorIdentity: ["G"],
  category: "creature",
});

/**
 * Cards whose figures come apart when a count and its filter disagree: rows of
 * several copies, a double-faced card, a land filed as a creature, a land saved
 * without its type line, a hybrid cost, and cards outside the main deck.
 */
const CARDS = [
  aDeckCard({
    id: "llanowar",
    name: "Llanowar Elves",
    manaCost: "{G}",
    cmc: 1,
    typeLine: "Creature — Elf Druid",
    category: "ramp",
    quantity: 4,
  }),
  aDeckCard({
    id: "sol-ring",
    name: "Sol Ring",
    manaCost: "{1}",
    cmc: 1,
    typeLine: "Artifact",
    category: "ramp",
  }),
  aDeckCard({
    id: "beast-within",
    name: "Beast Within",
    manaCost: "{2}{G}",
    cmc: 3,
    typeLine: "Instant",
    category: "removal",
    quantity: 2,
  }),
  aDeckCard({
    id: "harmonize",
    name: "Harmonize",
    manaCost: "{2}{G}{G}",
    cmc: 4,
    typeLine: "Sorcery",
    category: "draw",
  }),
  aDeckCard({
    id: "kitchen-finks",
    name: "Kitchen Finks",
    manaCost: "{1}{G/W}{G/W}",
    cmc: 3,
    typeLine: "Creature — Ouphe",
    category: "creature",
    quantity: 3,
  }),
  aDeckCard({
    id: "turntimber",
    name: "Turntimber Symbiosis // Turntimber, Serpentine Wood",
    manaCost: "{4}{G}{G}{G}",
    cmc: 7,
    typeLine: "Sorcery // Land",
    category: "other",
  }),
  aDeckCard({
    id: "arbor",
    name: "Dryad Arbor",
    manaCost: "",
    cmc: 0,
    typeLine: "Land Creature — Forest Dryad",
    colorIdentity: ["G"],
    category: "creature",
  }),
  aDeckCard({
    id: "temple-garden",
    name: "Temple Garden",
    manaCost: "",
    cmc: 0,
    typeLine: "",
    colorIdentity: ["G", "W"],
    category: "land",
  }),
  aDeckCard({
    id: "cradle",
    name: CRADLE_NAME,
    manaCost: "",
    cmc: 0,
    typeLine: "Legendary Land",
    colorIdentity: ["G"],
    category: "land",
    isGameChanger: true,
  }),
  aDeckCard({
    id: "forest",
    name: "Forest",
    manaCost: "",
    cmc: 0,
    typeLine: "Basic Land — Forest",
    colorIdentity: ["G"],
    category: "land",
    quantity: 12,
  }),
  aDeckCard({
    id: "krosan-grip",
    name: "Krosan Grip",
    manaCost: "{2}{G}",
    cmc: 3,
    typeLine: "Instant",
    category: "removal",
    zone: "sideboard",
  }),
];

beforeEach(() => {
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useUIStore.setState(useUIStore.getInitialState(), true);
  useDeckViewPreferencesStore.setState(
    { ...useDeckViewPreferencesStore.getInitialState(), viewMode: "list" },
    true
  );
  // jsdom does not implement scrollTo; framer-motion calls it while measuring the panels' entry.
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Opens the builder on Ezuri's deck, 28 cards and one in the sideboard. */
async function openDeck(locale: TestLocale = "en"): Promise<UserEvent> {
  saveGuestDeck({ ...createGuestDeck(), commander: EZURI, cards: CARDS });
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
  // The Game Changers list has answered: the deck's own flag is read against it.
  await screen.findByRole("button", { name: /\d+ \/ \S+ Game Changers$/ });
  return userEvent.setup();
}

/** The figures the player can press, by what they say. */
function figures(): readonly string[] {
  return screen
    .getAllByRole("button", { name: /^Show in the deck: / })
    .map((figure) =>
      (figure.textContent ?? "").replace("Show in the deck: ", "")
    );
}

/** The button of a figure, by the start of what it says. */
function figure(says: string): HTMLElement {
  return screen.getByRole("button", {
    name: (name) => name.startsWith(`Show in the deck: ${says}`),
  });
}

/** The names of the main deck cards on screen, by their remove buttons. */
function shownCards(): readonly string[] {
  return screen
    .queryAllByRole("button", {
      name: /^Remove (?!a copy|Ezuri|commander|the filter)/,
    })
    .map((button) => button.getAttribute("aria-label") ?? "")
    .map((label) => label.replace("Remove ", ""));
}

/** The panel an element sits in shows on a phone (jsdom applies no CSS). */
function isShownOnPhone(element: HTMLElement): boolean {
  return element.closest(".max-md\\:hidden") === null;
}

describe("a press on a figure of the statistics", () => {
  it("shows the cards it counts, on a chip that removes the filter", async () => {
    const user = await openDeck();

    await user.click(figure("Removal"));

    const chip = await screen.findByRole("button", {
      name: "Remove the filter Category: Removal",
    });
    expect(chip).toHaveFocus();
    expect(shownCards()).toEqual(["Beast Within"]);
    expect(screen.getByText("Showing 2 of 28")).toBeInTheDocument();
  });

  it(
    "shows as many cards as each figure says",
    { timeout: 60_000 },
    async () => {
      const user = await openDeck();
      const pressable = figures();
      expect(pressable).toEqual([
        expect.stringMatching(/^1 \/ \S+ Game Changers$/),
        expect.stringMatching(/^Lands ?15\//),
        expect.stringMatching(/^Ramp ?5\//),
        expect.stringMatching(/^Card draw ?1\//),
        expect.stringMatching(/^Removal ?2\//),
        "8 creatures",
        "15 lands",
        "2 instants",
        "2 sorceries",
        "1 artifact",
      ]);

      for (const says of pressable) {
        await user.click(figure(says));
        const count = /\d+/.exec(says)?.[0];
        expect(
          await screen.findByText(`Showing ${count} of 28`)
        ).toBeInTheDocument();
      }
    }
  );

  it(
    "shows as many cards as each mana curve bar, and each of its colors, says",
    { timeout: 60_000 },
    async () => {
      const user = await openDeck();
      const bars = screen
        .getAllByRole("button", { name: /^Mana value/ })
        .filter((bar) => !bar.hasAttribute("disabled"));
      expect(bars).toHaveLength(5);

      const pressed: string[] = [];
      for (const bar of bars) {
        await user.click(bar);
        const list = screen.getByRole("region", { name: /^Mana value/ });
        const heading = within(list).getByRole("heading").textContent ?? "";
        const count = /· (\d+) cards?$/.exec(heading)?.[1];
        await user.click(
          within(list).getByRole("button", { name: "Show in the deck" })
        );
        await screen.findByText(`Showing ${count} of 28`);

        for (const colour of within(list).getAllByRole("button", {
          name: /^Show in the deck: /,
        })) {
          await user.click(colour);
          const says = colour.textContent ?? "";
          await screen.findByText(`Showing ${/\d+/.exec(says)?.[0]} of 28`);
          pressed.push(`${heading}, ${says.replace("Show in the deck: ", "")}`);
        }
      }
      expect(pressed).toContain("Mana value 3 · 6 cards, White: 3");
      expect(pressed).toContain("Mana value 3 · 6 cards, Green: 6");
    }
  );

  it("takes the place of the words and values the player filtered by", async () => {
    const user = await openDeck();
    await user.click(screen.getByRole("button", { name: "Find a card" }));
    await user.type(await screen.findByRole("searchbox"), "forest");
    expect(screen.getByText("Showing 13 of 28")).toBeInTheDocument();

    await user.click(figure("Ramp"));

    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByText("Showing 5 of 28")).toBeInTheDocument();
  });

  it("opens the main deck from another tab and, on a phone, from the Stats", async () => {
    const user = await openDeck();
    await user.click(screen.getByRole("button", { name: /^Sideboard/ }));
    await user.click(screen.getByRole("button", { name: "More" }));
    await user.click(await screen.findByRole("button", { name: "Statistics" }));
    const mainTab = screen.getByRole("button", { name: /^Main/, hidden: true });
    expect(isShownOnPhone(mainTab)).toBe(false);

    await user.click(figure("2 instants"));

    expect(isShownOnPhone(mainTab)).toBe(true);
    expect(mainTab).toHaveAttribute("aria-pressed", "true");
    expect(
      await screen.findByRole("button", {
        name: "Remove the filter Type: Instant",
      })
    ).toHaveFocus();
  });

  it("takes the focus once: coming back to the main deck leaves it on the tab", async () => {
    const user = await openDeck();
    await user.click(figure("Removal"));
    await screen.findByText("Showing 2 of 28");

    await user.click(screen.getByRole("button", { name: /^Sideboard/ }));
    const mainTab = screen.getByRole("button", { name: /^Main/ });
    await user.click(mainTab);

    expect(screen.getByText("Showing 2 of 28")).toBeInTheDocument();
    expect(mainTab).toHaveFocus();
  });

  it("says in French what a press does", async () => {
    const user = await openDeck("fr");

    await user.click(
      screen.getByRole("button", {
        name: /^Afficher dans le deck : 2 éphémères/,
      })
    );

    expect(await screen.findByText("2 cartes sur 28")).toBeInTheDocument();
  });
});
