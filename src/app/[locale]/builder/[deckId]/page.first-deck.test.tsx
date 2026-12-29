/**
 * The first deck checklist in the builder, as the player with a first deck meets it (I-39
 * functional requirements 5.1 to 5.3,
 * docs/product/specs/i39-first-run-activation-and-measurement.md).
 *
 * Sociable: the page, the onboarding provider, the deck store, the playtest and this browser's
 * storage are real. MSW answers the server. The one seam is `@/i18n/navigation`, for the reason
 * `page.test.tsx`'s header gives.
 */
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { Session } from "next-auth";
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
import { firstBuildChecklistCode } from "@/components/onboarding/FirstBuildChecklistSlot";
import { OnboardingProvider } from "@/components/onboarding/OnboardingProvider";
import { playtestModalCode } from "@/components/playtest/PlaytestModalSlot";
import {
  createGuestDeck,
  GUEST_DECK_ID,
  saveGuestDeck,
} from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import {
  rememberChecklistView,
  rememberHandDealt,
} from "@/lib/onboarding/first-build-memory";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useUIStore } from "@/lib/ui/store";
import {
  blockBrowserStorage,
  restoreBrowserStorage,
} from "@/test/browser-storage";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { noDeckPrintingRule } from "@/test/no-printing-rule";
import { noSearchHelp } from "@/test/no-search-help";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { scryfallStandInHandlers } from "@/test/scryfall-stand-in";
import BuilderPage from "./page";

// eslint-disable-next-line no-restricted-syntax -- the one seam left; page.test.tsx's header says why and what removes it
vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

setupMsw(
  noSearchHelp,
  noDeckPrintingRule,
  http.get("/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  ),
  http.get("/api/search/translate", () =>
    HttpResponse.json({ available: false })
  ),
  http.get("/api/meta/:slug/history", () =>
    HttpResponse.json({ report: null, snapshotCount: 0, windowDays: 90 })
  ),
  http.get("/api/decks/:id/legality", () =>
    HttpResponse.json({ kind: "unsupported_format", format: "homebrew" })
  ),
  http.get("/api/decks/:id/playtest-sessions", () => HttpResponse.json([])),
  ...scryfallStandInHandlers()
);

// Both load on demand. Loaded once here, they show at once.
beforeAll(async () => {
  await firstBuildChecklistCode.load();
  await playtestModalCode.load();
});

beforeEach(() => {
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useDeckStore.setState({ searchViewMode: "list" });
  useUIStore.setState(useUIStore.getInitialState(), true);
  // jsdom does not implement scrollTo; framer-motion calls it while measuring the panels' entry.
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});

afterEach(() => {
  restoreBrowserStorage();
  // A value the browser takes again replaces the one it refused.
  rememberChecklistView("open");
  vi.restoreAllMocks();
});

const PLAYER: Session = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

const TALRAND = aDeckCard({ id: "talrand", name: "Talrand, Sky Summoner" });

/** `copies` Islands in the main deck. */
function islands(copies: number) {
  return [
    aDeckCard({
      id: "island",
      name: "Island",
      typeLine: "Basic Land — Island",
      category: "land",
      quantity: copies,
    }),
  ];
}

interface OpenOptions {
  readonly session?: Session | null;
  readonly locale?: TestLocale;
}

function openBuilder(
  deckId: string,
  { session = null, locale = "en" }: OpenOptions = {}
) {
  const router = {
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  };
  return renderWithProviders(
    <AppRouterContext.Provider value={router}>
      <PathParamsContext.Provider value={{ locale, deckId }}>
        <OnboardingProvider>
          <BuilderPage />
        </OnboardingProvider>
      </PathParamsContext.Provider>
    </AppRouterContext.Provider>,
    { session, locale }
  );
}

/** Leaves the checklist open, as a player who opened it on an earlier visit did. */
function leaveChecklistOpen(): void {
  rememberChecklistView("open");
}

/** Opens the guest builder on `saved`, kept in this browser. */
async function openGuestBuilder(
  saved: Partial<Deck>,
  options?: OpenOptions
): Promise<UserEvent> {
  saveGuestDeck({ ...createGuestDeck(), ...saved });
  openBuilder(GUEST_DECK_ID, options);
  await screen.findByRole("heading", {
    level: 1,
    name: options?.locale === "fr" ? "Deck invité" : "Guest Deck",
  });
  return userEvent.setup();
}

const CHECKLIST = { name: /^Your first deck/ };

function checklist(): HTMLElement {
  return screen.getByRole("region", CHECKLIST);
}

/** The lines of the checklist, as they read. */
function lines(): readonly (string | null)[] {
  return within(checklist())
    .getAllByRole("listitem")
    .map((line) => line.textContent);
}

describe("a guest's deck", () => {
  beforeEach(leaveChecklistOpen);

  it("lists what a Commander deck still needs, each line with its state in words and its tool", async () => {
    await openGuestBuilder({ cards: islands(1) });

    expect(
      within(checklist()).getByRole("heading", {
        level: 2,
        name: "Your first deck 1 of 5 done",
      })
    ).toBeInTheDocument();
    expect(lines()).toEqual([
      "A commander To doChoose a commander",
      "100 cards To do: 99 cards shortSearch for cards",
      "No legality problem Done",
      "An opening hand drawn To doDraw a hand",
      "The deck saved to an account To do: only this browser keeps it for nowSign in",
    ]);
    expect(
      within(checklist()).getByRole("link", { name: "Sign in" })
    ).toHaveAttribute("href", expect.stringContaining("/auth/signin"));
  });

  it("speaks French", async () => {
    await openGuestBuilder(
      { cards: islands(98), commander: TALRAND },
      { locale: "fr" }
    );

    const panel = screen.getByRole("region", { name: /^Votre premier deck/ });
    expect(
      within(panel)
        .getAllByRole("listitem")
        .map((line) => line.textContent)
    ).toEqual([
      "Un commandant Fait",
      "100 cartes À faire : 1 carte manquanteChercher des cartes",
      "Aucun problème de légalité Fait",
      "Une main de départ piochée À fairePiocher une main",
      "Le deck enregistré sur un compte À faire : seul ce navigateur le garde pour l’instantSe connecter",
    ]);
  });

  // CR 903.3 gives a commander to the Commander variants only; CR 100.2a asks for 60 or more.
  it("asks a Modern deck for no commander, and for its own card count", async () => {
    await openGuestBuilder({ format: "modern", cards: islands(60) });

    expect(lines().slice(0, 2)).toEqual([
      "60 cards or more Done",
      "No legality problem Done",
    ]);
    expect(
      within(checklist()).queryByText(/commander/i)
    ).not.toBeInTheDocument();
  });

  it("does not tick the legality of a deck with a banned card", async () => {
    await openGuestBuilder({
      cards: [aDeckCard({ name: "Black Lotus", isBanned: true })],
    });

    expect(lines()[2]).toBe(
      "No legality problem To do: the deck has a warning"
    );
  });

  it("follows the deck, not a press on a line", async () => {
    const user = await openGuestBuilder({ cards: islands(1) });

    await user.click(
      within(checklist()).getByRole("button", { name: "Choose a commander" })
    );

    expect(screen.getByRole("textbox", { name: /search/i })).toHaveFocus();
    expect(lines()[0]).toBe("A commander To doChoose a commander");

    useDeckStore.setState(({ decks }) => ({
      decks: {
        ...decks,
        [GUEST_DECK_ID]: { ...decks[GUEST_DECK_ID], commander: TALRAND },
      },
    }));

    await waitFor(() => expect(lines()[0]).toBe("A commander Done"));
  });

  it("ticks the hand once the playtest deals one, not when it opens, and takes the focus back", async () => {
    const user = await openGuestBuilder({
      cards: islands(60),
      commander: TALRAND,
    });
    const draw = within(checklist()).getByRole("button", {
      name: "Draw a hand",
    });

    await user.click(draw);
    const playtest = await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(playtest).not.toBeInTheDocument());
    expect(lines()[3]).toBe("An opening hand drawn To doDraw a hand");

    await user.click(draw);
    await user.click(
      await screen.findByRole("button", { name: "Draw opening hand" })
    );
    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(lines()[3]).toBe("An opening hand drawn DoneDraw a hand");
    expect(draw).toHaveFocus();
  });

  it("ticks the hand for one the keep drill deals", async () => {
    const user = await openGuestBuilder({
      cards: islands(60),
      commander: TALRAND,
    });

    await user.click(
      within(checklist()).getByRole("button", { name: "Draw a hand" })
    );
    await user.click(
      await screen.findByRole("button", { name: "Keep or mulligan drill" })
    );

    // The first Escape leaves the drill, the second the playtest.
    await user.keyboard("{Escape}{Escape}");

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(lines()[3]).toBe("An opening hand drawn DoneDraw a hand");
  });

  it("is not there beside the start panel, nor on any empty deck", async () => {
    const user = await openGuestBuilder({});
    expect(
      screen.getByRole("region", { name: "Start this deck" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", CHECKLIST)).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Dismiss the start panel" })
    );

    expect(screen.queryByRole("region", CHECKLIST)).not.toBeInTheDocument();
  });
});

describe("the checklist's room", () => {
  it("starts folded, and stays as the player left it on the next visit", async () => {
    const user = await openGuestBuilder({ cards: islands(1) });
    const title = within(checklist()).getByRole("button", CHECKLIST);
    expect(title).toHaveAttribute("aria-expanded", "false");
    expect(within(checklist()).queryByRole("list")).not.toBeInTheDocument();

    await user.click(title);
    expect(title).toHaveAttribute("aria-expanded", "true");
    expect(lines()).toHaveLength(5);

    cleanup();
    openBuilder(GUEST_DECK_ID);
    await user.click(
      await screen.findByRole("button", { ...CHECKLIST, expanded: true })
    );

    cleanup();
    openBuilder(GUEST_DECK_ID);
    expect(
      await screen.findByRole("button", { ...CHECKLIST, expanded: false })
    ).toBeInTheDocument();
  });

  it.each([
    {
      deck: { cards: islands(1) },
      locale: "en",
      title: "Your first deck 1 of 5 done Next: a commander to choose",
    },
    {
      deck: { cards: islands(33), commander: TALRAND },
      locale: "fr",
      title: "Votre premier deck 2 sur 5 faits Ensuite : 66 cartes manquantes",
    },
    {
      deck: { cards: islands(101), commander: TALRAND },
      locale: "en",
      title: "Your first deck 2 of 5 done Next: 2 cards over",
    },
    {
      deck: {
        format: "modern",
        cards: [
          aDeckCard({ name: "Black Lotus", isBanned: true, quantity: 60 }),
        ],
      },
      locale: "en",
      title: "Your first deck 1 of 4 done Next: the deck has a warning",
    },
    {
      deck: { cards: islands(99), commander: TALRAND },
      locale: "fr",
      title:
        "Votre premier deck 3 sur 5 faits Ensuite : une main de départ à piocher",
    },
  ] satisfies readonly {
    readonly deck: Partial<Deck>;
    readonly locale: TestLocale;
    readonly title: string;
  }[])("names what comes next while folded: $title", async (row) => {
    await openGuestBuilder(row.deck, { locale: row.locale });

    expect(screen.getByRole("button", { name: row.title })).toBeInTheDocument();
  });

  it("names the account once only the save is left, and no next step while open", async () => {
    const guest = createGuestDeck();
    rememberHandDealt(guest);
    const user = await openGuestBuilder({
      createdAt: guest.createdAt,
      cards: islands(99),
      commander: TALRAND,
    });
    const title = within(checklist()).getByRole("button", {
      name: "Your first deck 4 of 5 done Next: the deck to save to an account",
    });

    await user.click(title);

    expect(title).toHaveAccessibleName("Your first deck 4 of 5 done");
  });

  it("goes for good on one press, and gives the focus to the deck's name", async () => {
    const user = await openGuestBuilder({ cards: islands(1) });

    await user.click(
      within(checklist()).getByRole("button", { name: "Hide for good" })
    );

    expect(screen.queryByRole("region", CHECKLIST)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guest Deck" })).toHaveFocus();

    cleanup();
    openBuilder(GUEST_DECK_ID);
    await screen.findByRole("heading", { level: 1, name: "Guest Deck" });
    expect(screen.queryByRole("region", CHECKLIST)).not.toBeInTheDocument();
  });

  it("shows, and goes, in a browser that blocks its storage", async () => {
    const user = await openGuestBuilder({ cards: islands(1) });
    blockBrowserStorage();
    expect(checklist()).toBeInTheDocument();

    await user.click(
      within(checklist()).getByRole("button", { name: "Hide for good" })
    );

    expect(screen.queryByRole("region", CHECKLIST)).not.toBeInTheDocument();
  });

  it("shows when the browser holds a value it never wrote", async () => {
    localStorage.setItem("mab-first-deck-checklist", '{"broken":');
    localStorage.setItem("mab-hand-dealt", "[]");

    await openGuestBuilder({ cards: islands(1) });

    expect(checklist()).toBeInTheDocument();
  });
});

describe("an account's deck", () => {
  beforeEach(leaveChecklistOpen);

  const FIRST = aDeck({
    id: "first",
    name: "First",
    cards: islands(2),
    cardRowCount: 1,
  });

  async function openAccountBuilder(state: {
    readonly decks: readonly Deck[];
    readonly isLibraryWhole: boolean;
  }) {
    useDeckStore.setState({
      decks: Object.fromEntries(state.decks.map((deck) => [deck.id, deck])),
      isLibraryWhole: state.isLibraryWhole,
    });
    openBuilder("first", { session: PLAYER });
    await screen.findByRole("heading", { level: 1, name: "First" });
  }

  it("reads as saved, except while a change is on its way", async () => {
    await openAccountBuilder({ decks: [FIRST], isLibraryWhole: true });

    expect(lines()[4]).toBe("The deck saved to an account Done");

    useDeckStore.setState({ isSyncing: true });
    await waitFor(() =>
      expect(lines()[4]).toBe("The deck saved to an account Saving")
    );
  });

  it("waits for the server's answer before it calls the deck legal", async () => {
    await openAccountBuilder({ decks: [FIRST], isLibraryWhole: true });

    expect(lines()[2]).toBe("No legality problem Checking");
    await waitFor(() => expect(lines()[2]).toBe("No legality problem Done"), {
      timeout: 5_000,
    });
  });

  it("says so while folded once everything is done", async () => {
    rememberChecklistView("folded");
    const complete = {
      ...FIRST,
      cards: islands(99),
      commander: TALRAND,
    };
    rememberHandDealt(complete);

    await openAccountBuilder({ decks: [complete], isLibraryWhole: true });

    expect(
      await screen.findByRole(
        "button",
        { name: "Your first deck 5 of 5 done Everything is done" },
        { timeout: 5_000 }
      )
    ).toBeInTheDocument();
  });

  it("has no checklist when the player has a second deck", async () => {
    await openAccountBuilder({
      decks: [FIRST, aDeck({ id: "second" })],
      isLibraryWhole: true,
    });

    expect(screen.queryByRole("region", CHECKLIST)).not.toBeInTheDocument();
  });

  it("has none while the library may hold more decks", async () => {
    await openAccountBuilder({ decks: [FIRST], isLibraryWhole: false });

    expect(screen.queryByRole("region", CHECKLIST)).not.toBeInTheDocument();
  });
});
