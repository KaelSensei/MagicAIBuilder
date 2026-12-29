/**
 * Characterization of the builder page shell, `src/app/[locale]/builder/[deckId]/page.tsx`
 * (P1-11, audit TT-07). The page is the largest UI module of the app and had no unit test; these
 * tests pin what it does today so the Phase 6 split into layout, panels and modals cannot change
 * it unnoticed (ADR 0005, rule 6).
 *
 * Sociable: the page, every panel it mounts, the deck store and the UI store are the real ones.
 * MSW stands in for the network (the deck API, the shared Scryfall cache, meta history, the AI
 * routes), and Next's own app-router contexts carry the route params and the router, so nothing
 * in `next/navigation` or `next-auth/react` is mocked. `@/i18n/navigation` is the real module too:
 * `vitest.config.ts` inlines next-intl's navigation files, so the test reads localized paths. The
 * sibling page tests that still stub it do so from before that change, and can drop their stub.
 *
 * Tests named "currently … (pinned)" record odd behaviour on purpose. A `fix/` pull request that
 * changes it flips the test with its own Red.
 */
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, type HttpHandler, type JsonBodyType } from "msw";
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
  onTestFinished,
  vi,
} from "vitest";
import { exportModalCode } from "@/components/deck/ExportModalSlot";
import { loadAuditDialog } from "@/components/deck/testing/bracket-audit";
import { playtestModalCode } from "@/components/playtest/PlaytestModalSlot";
import { LEGALITY_CHECK_DELAY_MS } from "@/hooks/useDeckLegality";
import { useToastStore } from "@/hooks/useToast";
import { aiCallDenialBody } from "@/lib/ai/usage/denial";
import { useCollectionStore } from "@/lib/collection/store";
import type {
  ApiDeck,
  ApiDeckCard,
  ApiDeckListResponse,
} from "@/lib/db/deck-api";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { summarizeSessions } from "@/lib/playtest/session-input";
import { EMPTY_SEARCH_RESPONSE, type ScryfallCard } from "@/lib/scryfall/types";
import { useUIStore } from "@/lib/ui/store";
import { aLegalityVerdict } from "@/test/builders/legality";
import { HIDES_FOCUS_OUTLINE } from "@/test/focus-outline";
import { setupMsw } from "@/test/msw";
import { noDeckPrintingRule } from "@/test/no-printing-rule";
import { noPrintingRule } from "@/test/no-printing-rule";
import { noSearchHelp } from "@/test/no-search-help";
import { renderWithProviders, type TestLocale } from "@/test/render";
import BuilderPage from "./page";

const DECK_ID = "deck-1";
const SCRYFALL_NAMED = "https://api.scryfall.com/cards/named";
const SCRYFALL_SEARCH = "https://api.scryfall.com/cards/search";

/**
 * How long one search-result wait may take under the coverage run in CI,
 * where the debounced search and the row's render took more than a second.
 */
const SEARCH_ROW_WAIT_MS = 10_000;

/**
 * The limit for a test that waits for search rows. Vitest's default of 5
 * seconds is shorter than a single {@link SEARCH_ROW_WAIT_MS} wait, so on a
 * slow run the test failed with "Test timed out in 5000ms" before its own
 * waits could expire (CI runs 43684999921 and 43693127796, 2026-11-15).
 */
const SEARCH_TEST_TIMEOUT_MS = 30_000;

/** A signed-in player who owns the deck under test. */
const PLAYER: Session = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

/** A deck row as `GET /api/decks/:id` serves it; card data follows Scryfall's Oracle text. */
function row(name: string, card: Partial<ApiDeckCard>): ApiDeckCard {
  const slug = name.toLowerCase().replaceAll(/[^a-z]+/g, "-");
  return {
    id: `row-${slug}`,
    deckId: DECK_ID,
    scryfallId: `scryfall-${slug}`,
    name,
    manaCost: "",
    cmc: 0,
    typeLine: "",
    oracleText: "",
    colorIdentity: ["U"],
    isGameChanger: false,
    isBanned: false,
    price: null,
    imageUri: `https://cards.scryfall.io/normal/front/${slug}.jpg`,
    artCropUri: `https://cards.scryfall.io/art_crop/front/${slug}.jpg`,
    category: "other",
    quantity: 1,
    notes: null,
    zone: "main",
    isCommander: false,
    isPartner: false,
    ...card,
  };
}

const TALRAND = row("Talrand, Sky Summoner", {
  manaCost: "{2}{U}{U}",
  cmc: 4,
  typeLine: "Legendary Creature — Merfolk Wizard",
  oracleText:
    "Whenever you cast an instant or sorcery spell, create a 2/2 blue Drake creature token with flying.",
  power: "2",
  toughness: "2",
  category: "creature",
  isCommander: true,
});
const BARAL = row("Baral, Chief of Compliance", {
  manaCost: "{1}{U}",
  cmc: 2,
  typeLine: "Legendary Creature — Human Wizard",
  oracleText:
    "Instant and sorcery spells you cast cost {1} less to cast.\nWhenever a spell or ability you control counters a spell, you may draw a card. If you do, discard a card.",
  power: "1",
  toughness: "3",
  category: "creature",
});
const COUNTERSPELL = row("Counterspell", {
  manaCost: "{U}{U}",
  cmc: 2,
  typeLine: "Instant",
  oracleText: "Counter target spell.",
  category: "instant",
});
const SOL_RING = row("Sol Ring", {
  manaCost: "{1}",
  cmc: 1,
  typeLine: "Artifact",
  oracleText: "{T}: Add {C}{C}.",
  colorIdentity: [],
  category: "ramp",
});
const ISLANDS = row("Island", {
  typeLine: "Basic Land — Island",
  oracleText: "({T}: Add {U}.)",
  category: "land",
  quantity: 10,
});

/** The saved deck: Talrand leads 13 main-deck cards, so the counters read 14. */
function savedDeck(deck: Partial<ApiDeck> = {}): ApiDeck {
  return {
    id: DECK_ID,
    name: "Talrand Spells",
    format: "commander",
    folderId: null,
    budget: null,
    description: "",
    tags: [],
    shareToken: null,
    shareEnabled: false,
    isPublic: false,
    isAIGenerated: false,
    companion: null,
    maybeboard: [],
    pairingType: "none",
    createdAt: "2026-11-01T09:00:00.000Z",
    updatedAt: "2026-11-01T09:00:00.000Z",
    commanderId: TALRAND.scryfallId,
    commanderName: TALRAND.name,
    partnerId: null,
    companionId: null,
    targetBracket: 2,
    manualBracket: null,
    cards: [TALRAND, BARAL, COUNTERSPELL, SOL_RING, ISLANDS],
    ...deck,
  };
}

/** `GET /api/decks` keeps only the command zone of each deck, plus its row count. */
function listingOf(deck: ApiDeck): ApiDeckListResponse {
  return {
    decks: [
      {
        ...deck,
        cards: deck.cards.filter((card) => card.isCommander),
        _count: { cards: deck.cards.length },
      },
    ],
    total: 1,
    page: 0,
    limit: 20,
  };
}

/** A request the page sent, as `METHOD path?query` plus its JSON body when it has one. */
interface SentRequest {
  readonly line: string;
  readonly body?: JsonBodyType;
}

/** Every request the handlers below served during the current test, in order. */
let sent: SentRequest[] = [];

async function record(request: Request): Promise<void> {
  const url = new URL(request.url);
  const line = `${request.method} ${url.origin === location.origin ? "" : url.origin}${url.pathname}${url.search}`;
  const text = request.method === "GET" ? "" : await request.text();
  sent.push(text === "" ? { line } : { line, body: JSON.parse(text) });
}

/** The lines of the deck API requests sent so far. */
function deckApiLines(): readonly string[] {
  return sent
    .map((request) => request.line)
    .filter((line) => line.includes("/api/decks"));
}

/** The text of every toast on screen, in order; a toast raised by key shows its key. */
function toastTexts(): readonly string[] {
  return useToastStore
    .getState()
    .toasts.map((toast) =>
      typeof toast.message === "string" ? toast.message : toast.message.key
    );
}

/** A handler for one deck route that waits for the test to let the answer through. */
function heldUntilReleased(answer: () => Response): {
  readonly release: () => void;
  readonly handler: (input: { readonly request: Request }) => Promise<Response>;
} {
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    release,
    handler: async ({ request }) => {
      await record(request);
      await gate;
      return answer();
    },
  };
}

/** Renders the page at `/en/builder/<deckId>` the way the app router mounts it. */
function renderBuilder(
  deckId: string,
  session: Session | null,
  locale: TestLocale = "en"
): { readonly push: (href: string) => void } {
  const push = vi.fn<(href: string) => void>();
  const router = {
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push,
    replace: vi.fn(),
    prefetch: vi.fn(),
  };
  renderWithProviders(
    <AppRouterContext.Provider value={router}>
      <PathParamsContext.Provider value={{ locale, deckId }}>
        <BuilderPage />
      </PathParamsContext.Provider>
    </AppRouterContext.Provider>,
    { session: session, locale }
  );
  return { push };
}

/** How long a legality answer may take to show: the check's own delay, then a loaded CI runner. */
const LEGALITY_WAIT_MS = 5_000;

const pause = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Handlers that answer the deck's own request with `status` and the route's `error` text, and an empty listing. */
function deckAnsweredWith(
  status: number,
  error: string
): readonly HttpHandler[] {
  return [
    http.get("/api/decks/:id", () => HttpResponse.json({ error }, { status })),
    http.get("/api/decks", () =>
      HttpResponse.json({ decks: [], total: 0, page: 0, limit: 20 })
    ),
  ];
}

/** Opens the saved deck, waits for its title bar and returns the deck's name heading there. */
async function openSavedDeck(): Promise<HTMLElement> {
  renderBuilder(DECK_ID, PLAYER);
  return screen.findByRole("heading", { level: 1, name: "Talrand Spells" });
}

/** The button that starts a rename, inside the deck's name heading. */
function renameButton(deckName: HTMLElement): HTMLElement {
  return within(deckName).getByRole("button");
}

/**
 * Whether `element` is hidden on a phone, by its panel (`max-md`) or by a part that shows from `lg` up
 * only (`max-lg`). jsdom applies no CSS, so the Tailwind class is the only observable signal; the responsive E2E checks cover real visibility.
 */
function hiddenOnPhone(element: HTMLElement): boolean {
  for (
    let node: HTMLElement | null = element;
    node;
    node = node.parentElement
  ) {
    const { classList } = node;
    if (classList.contains("max-md:hidden")) return true;
    if (classList.contains("max-lg:hidden")) return true;
  }
  return false;
}

/**
 * A search mode button. "Name" and "By Color" also name the deck's sort and grouping buttons
 * (pinned below), so the search modes are looked for in their own group.
 */
function searchMode(name: string): HTMLElement {
  return within(screen.getByRole("group", { name: "Search mode" })).getByRole(
    "button",
    { name }
  );
}

/**
 * The search panel: the nearest ancestor of its mode buttons that carries the
 * `--search-w` width variable.
 */
function searchPanel(): HTMLElement | null {
  for (
    let node: HTMLElement | null = searchMode("By Set");
    node;
    node = node.parentElement
  ) {
    if (node.style.getPropertyValue("--search-w")) return node;
  }
  return null;
}

/**
 * The width the player set for the search panel. It is a CSS variable that
 * only the `lg` class reads (I-117 requirement 3.1), not an inline `width`.
 */
function searchPanelWidth(): string {
  return searchPanel()?.style.getPropertyValue("--search-w") ?? "";
}

beforeEach(() => {
  sent = [];
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useUIStore.setState(useUIStore.getInitialState(), true);
  useToastStore.setState({ toasts: [] });
  // jsdom does not implement scrollTo; framer-motion calls it while measuring the panels' entry.
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("characterization: builder page shell", () => {
  const server = setupMsw(
    noSearchHelp,
    noDeckPrintingRule,
    http.get("/api/decks/:id/legality", () =>
      HttpResponse.json(aLegalityVerdict())
    ),
    http.get("/api/decks/:id", async ({ request }) => {
      await record(request);
      return HttpResponse.json(savedDeck());
    }),
    http.get("/api/decks", async ({ request }) => {
      await record(request);
      return HttpResponse.json(listingOf(savedDeck()));
    }),
    http.patch("/api/decks/:id", async ({ request }) => {
      await record(request);
      return HttpResponse.json(savedDeck());
    }),
    // Game Changers, banlist and the search panel all read the shared Scryfall cache. The lists are
    // empty: this file pins the shell, not the catalogue.
    http.get("/api/cache/search", async ({ request }) => {
      await record(request);
      return HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE });
    }),
    http.get("/api/search/translate", () =>
      HttpResponse.json({ available: false })
    ),
    // An owned row's badge loads the commitment index; no other deck commits a copy here.
    // The bracket audit reads it once opened; no announcement concerns these decks (I-48 slice 5).
    http.get("/api/rules/commander", () =>
      HttpResponse.json({
        date: "2026-02-09",
        changes: [],
      })
    ),
    http.get("/api/collection/commitments", () =>
      HttpResponse.json({ printings: [] })
    ),
    http.get("/api/meta/:slug/history", () =>
      HttpResponse.json({ report: null, snapshotCount: 0, windowDays: 90 })
    )
  );

  describe("the server's legality verdict (I-42 slice 2)", () => {
    it("is asked for the deck that opens, and again once a new format is saved", async () => {
      const save = heldUntilReleased(() => HttpResponse.json(savedDeck()));
      const asked: string[] = [];
      server.use(
        http.patch("/api/decks/:id", save.handler),
        http.get<{ id: string }>("/api/decks/:id/legality", ({ params }) => {
          asked.push(params.id);
          return HttpResponse.json(
            asked.length === 1
              ? aLegalityVerdict({ name: "Sol Ring", reason: "not_legal" })
              : { ...aLegalityVerdict(), format: "brawl" }
          );
        })
      );
      await openSavedDeck();
      expect(
        await screen.findByText(
          "1 card is not legal in Commander",
          {},
          { timeout: LEGALITY_WAIT_MS }
        )
      ).toBeInTheDocument();
      expect(asked).toEqual([DECK_ID]);

      let saved: Promise<unknown> = Promise.resolve();
      act(() => {
        saved = useDeckStore.getState().setFormat("brawl");
      });
      // While the new format is on its way, the server would judge the old one.
      expect(screen.getByText("Checking card legality…")).toBeInTheDocument();
      await act(() => pause(LEGALITY_CHECK_DELAY_MS * 1.5));
      expect(asked).toHaveLength(1);

      await act(async () => {
        save.release();
        await saved;
      });
      expect(
        await screen.findByText(
          "Every card is legal in Brawl.",
          {},
          { timeout: LEGALITY_WAIT_MS }
        )
      ).toBeInTheDocument();
      expect(asked).toEqual([DECK_ID, DECK_ID]);
    }, 20_000);
  });

  describe("opening a saved deck", () => {
    it("shows the loading state until the deck arrives, then the title bar and the three panels", async () => {
      const deckRequest = heldUntilReleased(() =>
        HttpResponse.json(savedDeck())
      );
      server.use(http.get("/api/decks/:id", deckRequest.handler));

      renderBuilder(DECK_ID, PLAYER);

      expect(await screen.findByText("Loading deck…")).toHaveAttribute(
        "aria-busy",
        "true"
      );
      expect(
        screen.queryByRole("heading", { level: 1 })
      ).not.toBeInTheDocument();

      act(() => deckRequest.release());

      expect(
        await screen.findByRole("heading", { level: 1, name: "Talrand Spells" })
      ).toBeInTheDocument();
      expect(screen.queryByText("Loading deck…")).not.toBeInTheDocument();
      // Search panel: the three search modes.
      for (const mode of ["Name", "By Set", "By Color"]) {
        expect(searchMode(mode)).toBeInTheDocument();
      }
      // Deck panel: the three zone tabs, main selected.
      expect(screen.getByRole("button", { name: "Main (14)" })).toHaveAttribute(
        "aria-pressed",
        "true"
      );
      expect(
        screen.getByRole("button", { name: "Sideboard (0)" })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Considering (0)" })
      ).toBeInTheDocument();
      // Stats panel: deck details first, then the analysis panels.
      expect(
        screen.getByRole("region", { name: "Deck details" })
      ).toBeInTheDocument();
      expect(screen.getByText("Estimated bracket")).toBeInTheDocument();
      expect(
        await screen.findByRole("button", { name: "Analyze Deck" })
      ).toBeEnabled();
    });

    it("asks the deck API for the deck by id and for the first page of the deck listing", async () => {
      await openSavedDeck();

      expect([...deckApiLines()].sort()).toEqual([
        `GET /api/decks/${DECK_ID}`,
        "GET /api/decks?page=0&limit=50",
      ]);
    });

    it("names the deck in the title bar and counts the main deck plus the commander out of 100 there and in the editor", async () => {
      await openSavedDeck();

      // The title bar counts "14 / 100"; the deck editor, the stats panel's deck checks and the
      // deck summary bar "14/100".
      expect(screen.getByText("14 / 100")).toBeInTheDocument();
      expect(screen.getAllByText("14/100")).toHaveLength(3);
      expect(
        screen.getByRole("button", { name: "Talrand Spells" })
      ).toHaveAccessibleDescription("Click to rename");
    });

    it("mounts the deck summary bar under the three panels, with the count, the format and bracket, and the price", async () => {
      await openSavedDeck();

      const summary = screen.getByRole("region", { name: "Deck summary" });
      expect(within(summary).getByText("14/100")).toBeInTheDocument();
      expect(
        within(summary).getByText(
          /^Commander · Bracket [1-5] \(combos not checked\)$/
        )
      ).toBeInTheDocument();
      // No row of the saved deck has a price, so the bar says so rather than "USD 0.00" (I-01).
      expect(within(summary).getByText("Price unknown")).toBeInTheDocument();
      expect(within(summary).queryByText(/USD/)).not.toBeInTheDocument();
      expect(hiddenOnPhone(summary)).toBe(false);
    });

    it("renames the deck from the title bar on Enter", async () => {
      // The player clicks the deck name, the title bar's heading. Finding the rename button by
      // role and name computed the name of every button on the page (122, about 300 ms), which
      // helped this test past Vitest's 5 s under a loaded full run. "names the deck in the title
      // bar…" above pins that button, named "Talrand Spells" and described "Click to rename".
      await userEvent.click(renameButton(await openSavedDeck()));
      const name = screen.getByRole("textbox", { name: "Click to rename" });
      await userEvent.clear(name);
      // Pasted, then Enter: the name draft is state of the whole page, so typing the name key by
      // key re-rendered every panel once per key.
      await userEvent.paste("Talrand Tempo");
      await userEvent.keyboard("{Enter}");

      expect(
        await screen.findByRole("heading", { level: 1, name: "Talrand Tempo" })
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(
          sent.filter(
            (request) => request.line === `PATCH /api/decks/${DECK_ID}`
          )
        ).toEqual([
          {
            line: `PATCH /api/decks/${DECK_ID}`,
            body: { name: "Talrand Tempo" },
          },
        ])
      );
    });

    // Design audit S1: the deck-name field hid its outline; only its accent
    // underline marked it, the same at rest as with focus.
    it("leaves the app's focus outline visible on the deck-name field", async () => {
      await userEvent.click(renameButton(await openSavedDeck()));

      expect(
        screen.getByRole("textbox", { name: "Click to rename" }).className
      ).not.toMatch(HIDES_FOCUS_OUTLINE);
    });

    it("duplicates the deck and opens the copy", async () => {
      server.use(
        http.post("/api/decks/:id/duplicate", async ({ request }) => {
          await record(request);
          return HttpResponse.json(
            savedDeck({ id: "deck-2", name: "Talrand Spells (copy)" })
          );
        })
      );
      const { push } = renderBuilder(DECK_ID, PLAYER);
      await screen.findByRole("heading", { level: 1, name: "Talrand Spells" });

      await userEvent.click(screen.getByRole("button", { name: "Duplicate" }));

      await waitFor(() => expect(push).toHaveBeenCalledWith("/builder/deck-2"));
      expect(deckApiLines()).toContain(`POST /api/decks/${DECK_ID}/duplicate`);
    });

    it("announces the copy by name in the player's language when it opens it", async () => {
      server.use(
        http.post("/api/decks/:id/duplicate", () =>
          HttpResponse.json(
            savedDeck({ id: "deck-2", name: "Talrand Spells (Copy)" }),
            { status: 201 }
          )
        )
      );
      const { push } = renderBuilder(DECK_ID, PLAYER, "fr");
      await screen.findByRole("heading", { level: 1, name: "Talrand Spells" });

      await userEvent.click(screen.getByRole("button", { name: "Dupliquer" }));

      // The French address at once, not `/builder/…` and the middleware's redirect.
      await waitFor(() =>
        expect(push).toHaveBeenCalledWith("/fr/builder/deck-2")
      );
      expect(toastTexts()).toEqual([
        "Deck dupliqué : « Talrand Spells (Copy) »",
      ]);
    });

    // The server named every copy « … (Copy) », whatever the player's language (I-04).
    it("asks for the copy under a name in the player's language", async () => {
      server.use(
        http.post("/api/decks/:id/duplicate", async ({ request }) => {
          await record(request);
          return HttpResponse.json(
            savedDeck({ id: "deck-2", name: "Talrand Spells (copie)" }),
            { status: 201 }
          );
        })
      );
      const { push } = renderBuilder(DECK_ID, PLAYER, "fr");
      await screen.findByRole("heading", { level: 1, name: "Talrand Spells" });

      await userEvent.click(screen.getByRole("button", { name: "Dupliquer" }));

      await waitFor(() =>
        expect(push).toHaveBeenCalledWith("/fr/builder/deck-2")
      );
      expect(
        sent.filter(
          (request) => request.line === `POST /api/decks/${DECK_ID}/duplicate`
        )
      ).toEqual([
        {
          line: `POST /api/decks/${DECK_ID}/duplicate`,
          body: { name: "Talrand Spells (copie)" },
        },
      ]);
    });

    // The handler had no catch: the rejection went unhandled and the player saw nothing (I-01).
    it("says in the player's language that the copy failed, and stays on the deck, when the server fails", async () => {
      server.use(
        http.post("/api/decks/:id/duplicate", () =>
          HttpResponse.json(
            { error: "Failed to duplicate deck" },
            { status: 500 }
          )
        )
      );
      const { push } = renderBuilder(DECK_ID, PLAYER, "fr");
      await screen.findByRole("heading", { level: 1, name: "Talrand Spells" });

      await userEvent.click(screen.getByRole("button", { name: "Dupliquer" }));

      await waitFor(() =>
        expect(toastTexts()).toEqual([
          "Impossible de dupliquer le deck. Réessayez.",
        ])
      );
      expect(push).not.toHaveBeenCalled();
      expect(useDeckStore.getState().activeDeckId).toBe(DECK_ID);
      expect(useDeckStore.getState().isSyncing).toBe(false);
    });

    // The toast said the deck was gone while the builder kept showing it (I-01).
    it("shows 'Deck not found' with the way back to the decks, and only the duplicate's toast, when the deck no longer exists", async () => {
      server.use(
        http.post("/api/decks/:id/duplicate", () =>
          HttpResponse.json({ error: "Deck not found" }, { status: 404 })
        )
      );
      const { push } = renderBuilder(DECK_ID, PLAYER);
      await screen.findByRole("heading", { level: 1, name: "Talrand Spells" });
      server.use(...deckAnsweredWith(404, "Deck not found"));

      await userEvent.click(screen.getByRole("button", { name: "Duplicate" }));

      expect(await screen.findByText("Deck not found")).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Back to My Decks" })
      ).toHaveAttribute("href", "/decks");
      expect(
        screen.queryByRole("button", { name: "Try again" })
      ).not.toBeInTheDocument();
      expect(toastTexts()).toEqual([
        "This deck no longer exists, so it cannot be duplicated.",
      ]);
      expect(push).not.toHaveBeenCalled();
    });

    // CR 100.2a: a constructed deck holds at least 60 cards, not Commander's 100.
    it("counts a Standard deck of 60 cards out of 60 in the title bar and, as a full deck, in the editor", async () => {
      server.use(
        http.get("/api/decks/:id", () =>
          HttpResponse.json(
            savedDeck({
              format: "standard",
              commanderId: null,
              commanderName: null,
              cards: [{ ...ISLANDS, quantity: 60 }],
            })
          )
        )
      );

      renderBuilder(DECK_ID, PLAYER);
      await screen.findByRole("heading", { level: 1, name: "Talrand Spells" });

      expect(screen.getByText("60 / 60+")).toBeInTheDocument();
      const editorToolbar = screen.getByRole("toolbar", { name: "Deck view" });
      expect(within(editorToolbar).getByText("60/60+")).toHaveClass(
        "text-[var(--tone-success)]"
      );
    });

    // CR 903.5a: a Commander deck holds exactly 100 cards, the commander included.
    it("announces a 100-card Commander deck in the title bar as complete", async () => {
      server.use(
        http.get("/api/decks/:id", () =>
          HttpResponse.json(
            savedDeck({ cards: [TALRAND, { ...ISLANDS, quantity: 99 }] })
          )
        )
      );

      await openSavedDeck();

      const titleBarCount = screen.getByText("100 / 100");
      expect(titleBarCount).toHaveTextContent("100 / 100 (complete)");
      expect(titleBarCount).toHaveClass("text-[var(--tone-success)]");
    });

    it("announces in the title bar how many cards a Commander deck still lacks", async () => {
      await openSavedDeck();

      const titleBarCount = screen.getByText("14 / 100");
      expect(titleBarCount).toHaveTextContent("14 / 100 (86 cards short)");
      expect(titleBarCount).not.toHaveClass("text-[var(--tone-success)]");
    });

    it("announces in the title bar how many cards a Commander deck is over", async () => {
      server.use(
        http.get("/api/decks/:id", () =>
          HttpResponse.json(
            savedDeck({ cards: [TALRAND, { ...ISLANDS, quantity: 101 }] })
          )
        )
      );

      await openSavedDeck();

      expect(screen.getByText("102 / 100")).toHaveTextContent(
        "102 / 100 (2 cards over)"
      );
    });

    it("lists commander-legal cards in the search panel before anything is typed", async () => {
      await openSavedDeck();

      await waitFor(() =>
        expect(sent.map((request) => request.line)).toContain(
          "GET /api/cache/search?query=legal%3Acommander&page=1"
        )
      );
      expect(
        await screen.findByText("No cards found. Try a different search.")
      ).toBeInTheDocument();
    });

    it("names the card search box, not only by its placeholder", async () => {
      await openSavedDeck();

      expect(screen.getByPlaceholderText("Search cards…")).toHaveAccessibleName(
        "Search cards"
      );
    });

    it("looks a card of the deck grid up for the printing picker when its image, which says so, is pressed", async () => {
      server.use(
        http.get(SCRYFALL_NAMED, async ({ request }) => {
          await record(request);
          return HttpResponse.json(
            { object: "error", code: "not_found", status: 404, details: "" },
            { status: 404 }
          );
        })
      );
      await openSavedDeck();

      await userEvent.click(
        screen.getByRole("button", {
          name: "Change the printing of Counterspell",
        })
      );

      await waitFor(() =>
        expect(sent.map((request) => request.line)).toContain(
          `GET ${SCRYFALL_NAMED}?fuzzy=Counterspell`
        )
      );
      expect(deckApiLines().filter((line) => !line.startsWith("GET"))).toEqual(
        []
      );
    });
  });

  describe("the deck summary bar's bracket and the combo lookup", () => {
    /**
     * The saved deck with five more spells: Talrand and nine main-deck rows reach the ten names
     * the combo lookup (`useCombos`) waits for before it asks `POST /api/combos`.
     */
    function aDeckTheComboLookupChecks(): ApiDeck {
      const cantrips = ["Ponder", "Preordain", "Brainstorm", "Opt", "Consider"];
      return savedDeck({
        cards: [
          ...savedDeck().cards,
          ...cantrips.map((name) =>
            row(name, { manaCost: "{U}", cmc: 1, typeLine: "Sorcery" })
          ),
        ],
      });
    }

    /** The format and bracket line of the deck summary bar. */
    function summaryBracket(): HTMLElement {
      return within(
        screen.getByRole("region", { name: "Deck summary" })
      ).getByText(/^Commander · Bracket/);
    }

    it("says the bracket does not count combos yet while the lookup has not answered, then reads as before", async () => {
      const comboLookup = heldUntilReleased(() =>
        HttpResponse.json({ combos: [] })
      );
      server.use(
        http.get("/api/decks/:id", () =>
          HttpResponse.json(aDeckTheComboLookupChecks())
        ),
        http.post("/api/combos", comboLookup.handler)
      );

      await openSavedDeck();
      await waitFor(() =>
        expect(sent.map((request) => request.line)).toContain(
          "POST /api/combos"
        )
      );

      expect(summaryBracket()).toHaveTextContent(
        /^Commander · Bracket [1-5] \(combos not checked yet\)$/
      );

      act(() => comboLookup.release());

      await waitFor(() =>
        expect(summaryBracket()).toHaveTextContent(
          /^Commander · Bracket [1-5]$/
        )
      );
    });

    // #2060 QA r2 finding 2: the panel counted the deck's rows (commander left
    // out) where the lookup counts names (commander included), so at exactly
    // ten names it asked for ten cards over the lookup's own answer.
    it("shows the lookup's answer in the Combos panel at exactly ten names, not a request for ten cards", async () => {
      server.use(
        http.get("/api/decks/:id", () =>
          HttpResponse.json(aDeckTheComboLookupChecks())
        ),
        http.post("/api/combos", () => HttpResponse.json({ combos: [] }))
      );

      await openSavedDeck();

      expect(
        await screen.findByText("No known combos detected")
      ).toBeInTheDocument();
      expect(
        screen.queryByText("Add at least 10 cards to detect combos")
      ).toBeNull();
    });

    it("says the bracket was made without the combo check once the lookup failed", async () => {
      server.use(
        http.get("/api/decks/:id", () =>
          HttpResponse.json(aDeckTheComboLookupChecks())
        ),
        http.post("/api/combos", () =>
          HttpResponse.json({ error: "Spellbook unavailable" }, { status: 502 })
        )
      );

      await openSavedDeck();

      await waitFor(() =>
        expect(summaryBracket()).toHaveTextContent(
          /^Commander · Bracket [1-5] \(combos not checked\)$/
        )
      );
    });
  });

  describe("when the deck cannot be opened", () => {
    it("offers 'Try again' after a 503 and opens the deck once the retry succeeds", async () => {
      let attempts = 0;
      server.use(
        http.get("/api/decks/:id", async ({ request }) => {
          await record(request);
          attempts += 1;
          return attempts === 1
            ? HttpResponse.json(
                { error: "Database unavailable" },
                { status: 503 }
              )
            : HttpResponse.json(savedDeck());
        })
      );
      renderBuilder(DECK_ID, PLAYER);

      expect(
        await screen.findByText("Something went wrong")
      ).toBeInTheDocument();
      expect(screen.getByRole("alert")).toHaveTextContent(
        "An unexpected error interrupted this page."
      );
      await userEvent.click(screen.getByRole("button", { name: "Try again" }));

      expect(
        await screen.findByRole("heading", { level: 1, name: "Talrand Spells" })
      ).toBeInTheDocument();
      expect(
        deckApiLines().filter((line) => line === `GET /api/decks/${DECK_ID}`)
      ).toHaveLength(2);
    });

    it("currently keeps the error and an enabled 'Try again' on screen while the retry loads (pinned)", async () => {
      const retry = heldUntilReleased(() => HttpResponse.json(savedDeck()));
      let attempts = 0;
      server.use(
        http.get("/api/decks/:id", async (input) => {
          attempts += 1;
          if (attempts > 1) return retry.handler(input);
          await record(input.request);
          return HttpResponse.json(
            { error: "Database unavailable" },
            { status: 503 }
          );
        })
      );
      renderBuilder(DECK_ID, PLAYER);

      await userEvent.click(
        await screen.findByRole("button", { name: "Try again" })
      );
      await waitFor(() => expect(attempts).toBe(2));

      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
      expect(screen.queryByText("Loading deck…")).not.toBeInTheDocument();

      act(() => retry.release());
      expect(
        await screen.findByRole("heading", { level: 1, name: "Talrand Spells" })
      ).toBeInTheDocument();
    });

    it("says 'Deck not found' with a way back to the decks and no retry when the server does not find the deck (I-01)", async () => {
      server.use(...deckAnsweredWith(404, "Deck not found"));

      renderBuilder(DECK_ID, PLAYER);

      expect(await screen.findByText("Deck not found")).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Back to My Decks" })
      ).toHaveAttribute("href", "/decks");
      expect(
        screen.queryByRole("button", { name: "Try again" })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText("Something went wrong")
      ).not.toBeInTheDocument();
    });

    it("says the deck was not found in the player's language (I-01)", async () => {
      server.use(...deckAnsweredWith(404, "Deck not found"));

      renderBuilder(DECK_ID, PLAYER, "fr");

      expect(await screen.findByText("Deck introuvable")).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Retour à mes decks" })
      ).toHaveAttribute("href", "/fr/decks");
    });

    it("keeps 'Something went wrong' and its retry when the server fails to answer the deck (I-01)", async () => {
      server.use(...deckAnsweredWith(500, "Failed to fetch deck"));

      renderBuilder(DECK_ID, PLAYER);

      expect(
        await screen.findByText("Something went wrong")
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Try again" })
      ).toBeInTheDocument();
      expect(screen.queryByText("Deck not found")).not.toBeInTheDocument();
    });

    it("currently reports a failed deck listing while the deck itself is still loading (pinned)", async () => {
      const deckRequest = heldUntilReleased(() =>
        HttpResponse.json(savedDeck())
      );
      server.use(
        http.get("/api/decks/:id", deckRequest.handler),
        http.get("/api/decks", () =>
          HttpResponse.json({ error: "Database unavailable" }, { status: 503 })
        )
      );

      renderBuilder(DECK_ID, PLAYER);

      expect(
        await screen.findByText("Could not load your decks")
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();

      act(() => deckRequest.release());
      expect(
        await screen.findByRole("heading", { level: 1, name: "Talrand Spells" })
      ).toBeInTheDocument();
    });
  });

  describe("the guest deck", () => {
    it("opens the browser-only guest deck, empty at 0 of 100, without calling the deck API", async () => {
      renderBuilder(GUEST_DECK_ID, null);

      expect(
        await screen.findByRole("heading", { level: 1, name: "Guest Deck" })
      ).toBeInTheDocument();
      expect(screen.getByText("Guest deck.")).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Create account" })
      ).toHaveAttribute("href", "/auth/signup?callbackUrl=%2Fbuilder%2Fguest");
      expect(screen.getByText("0 / 100")).toBeInTheDocument();
      // The deck editor, the deck checks and the deck summary bar.
      expect(screen.getAllByText("0/100")).toHaveLength(3);
      expect(
        within(screen.getByRole("region", { name: "Deck summary" })).getByText(
          "0/100"
        )
      ).toBeInTheDocument();
      expect(deckApiLines()).toEqual([]);
    });

    it("hides Duplicate and the public switch, and keeps AI analysis off without a commander", async () => {
      renderBuilder(GUEST_DECK_ID, null);
      await screen.findByRole("heading", { level: 1, name: "Guest Deck" });

      expect(
        screen.queryByRole("button", { name: "Duplicate" })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("switch", { name: "Make deck public" })
      ).not.toBeInTheDocument();
      expect(
        await screen.findByRole("button", { name: "Analyze Deck" })
      ).toBeDisabled();
    });

    it("offers Duplicate and the public switch on a saved deck", async () => {
      await openSavedDeck();

      expect(
        screen.getByRole("button", { name: "Duplicate" })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("switch", { name: "Make deck public" })
      ).not.toBeChecked();
    });

    // The share popover was dropped from this row by 7ce381b4 without a word (OD-01 mounts it again).
    it("offers the share link popover among the deck actions of a saved deck", async () => {
      await openSavedDeck();

      await userEvent.click(screen.getByRole("button", { name: "Share" }));

      expect(
        screen.getByRole("dialog", { name: "Share deck" })
      ).toBeInTheDocument();
    });

    it("offers no share link on the browser-only guest deck", async () => {
      renderBuilder(GUEST_DECK_ID, null);
      await screen.findByRole("heading", { level: 1, name: "Guest Deck" });

      expect(
        screen.queryByRole("button", { name: "Share" })
      ).not.toBeInTheDocument();
    });
  });

  describe("panel toggles", () => {
    it("shows and hides the search filters from the name search", async () => {
      await openSavedDeck();

      await userEvent.click(
        screen.getByRole("button", { name: "Show filters" })
      );
      expect(
        screen.getByRole("button", { name: "Hide filters" })
      ).toBeInTheDocument();
      expect(await screen.findByText("Colors")).toBeInTheDocument();

      await userEvent.click(
        screen.getByRole("button", { name: "Hide filters" })
      );
      expect(
        screen.getByRole("button", { name: "Show filters" })
      ).toBeInTheDocument();
      expect(screen.queryByText("Colors")).not.toBeInTheDocument();
    });

    it("switches the search panel between name, set and colour search", async () => {
      await openSavedDeck();

      await userEvent.click(searchMode("By Set"));
      expect(
        screen.queryByRole("button", { name: "Show filters" })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByPlaceholderText("Search cards…")
      ).not.toBeInTheDocument();

      await userEvent.click(searchMode("By Color"));
      expect(screen.getByRole("button", { name: /^Blue/ })).toBeInTheDocument();

      await userEvent.click(searchMode("Name"));
      expect(
        screen.getByRole("button", { name: "Show filters" })
      ).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Search cards…")).toBeInTheDocument();
    });

    it("currently gives two search modes the names of the deck's sort and grouping buttons (pinned)", async () => {
      await openSavedDeck();

      const named = screen.getAllByRole("button", { name: "Name" });
      expect(named).toHaveLength(2);
      expect(screen.getByRole("group", { name: "Sort by" })).toContainElement(
        named[1] ?? null
      );
      const byColor = screen.getAllByRole("button", { name: "By Color" });
      expect(byColor).toHaveLength(2);
      expect(screen.getByRole("group", { name: "Group by" })).toContainElement(
        byColor[1] ?? null
      );
    });

    // I-117 requirement 3.2 and owner decision 2026-12-21: on a tablet
    // the title bar keeps the deck name and three actions at 44 px on touch; the
    // others move into "More actions", which holds them all. A phone keeps the
    // same three, and has the others in its toolbar's More sheet (I-37).
    it("keeps three touch-sized actions and moves the others into More actions", async () => {
      await openSavedDeck();

      for (const name of ["Playtest", "Export"]) {
        expect(screen.getByRole("button", { name })).toHaveClass(
          "[@media(pointer:coarse)]:min-h-11"
        );
      }
      expect(
        within(screen.getByRole("heading", { level: 1 })).getByText(
          "Talrand Spells"
        )
      ).toHaveClass("truncate");
      expect(screen.getAllByRole("button", { name: "Duplicate" })).toHaveLength(
        1
      );

      fireEvent.click(screen.getByRole("button", { name: "More actions" }));

      const menu = screen.getByRole("region", { name: "More actions" });
      for (const name of ["Duplicate", "Bulk Edit", "Delete deck"]) {
        expect(within(menu).getByRole("button", { name })).toBeInTheDocument();
      }
    });

    it("holds every action of the deck in the phone's More sheet, and shares from the title bar's own button", async () => {
      await openSavedDeck();

      await userEvent.click(screen.getByRole("button", { name: "More" }));

      const sheet = within(await screen.findByRole("dialog"));
      for (const name of [
        "Statistics",
        "Playtest",
        "Share",
        "Export",
        "Duplicate",
        "Delete deck",
        "Bulk Edit",
        "Shortcuts",
      ]) {
        expect(sheet.getByRole("button", { name })).toBeInTheDocument();
      }
      expect(
        sheet.getByRole("switch", { name: /public/i })
      ).toBeInTheDocument();

      await userEvent.click(sheet.getByRole("button", { name: "Share" }));

      expect(
        screen.getByRole("dialog", { name: "Share deck" })
      ).toBeInTheDocument();
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
    });

    // I-04 (WCAG 2.2 SC 1.3.1, 2.4.6): a screen reader jumps from one heading to the next, and
    // the panels' titles were plain paragraphs.
    it("gives the Stats an outline: a heading per panel, and one per part under it", async () => {
      await openSavedDeck();
      // The library holds this deck alone, so its checklist joins the page, on demand (I-39).
      await screen.findByRole("heading", { name: /^Your first deck/ });

      const headings = screen
        .getAllByRole("heading")
        .map(({ tagName, textContent }) => `${tagName} ${textContent.trim()}`);

      expect(headings).toEqual([
        "H1 Talrand Spells",
        "H2 What the marks and icons mean",
        // Its count follows the legality check, which answers in its own time.
        expect.stringMatching(/^H2 Your first deck /),
        "H2 Deck details",
        "H3 To reach Bracket 2",
        "H2 Estimated bracket",
        "H3 Legality errors (1)",
        "H3 Strategic suggestions (3)",
        "H2 History",
        "H2 Card packages",
        "H2 AI Suggestions",
        "H2 Combos",
        "H2 Meta Analysis",
        "H2 Meta shifts",
        "H2 Deck collection10/14",
        "H2 Stats",
        "H3 Mana Curve",
        "H3 Color Distribution",
        "H3 Archetypes",
        "H3 Deck Checks",
        "H3 Mana base check",
        "H4 Sources per colour",
        "H3 Turn 1 Playability",
        "H3 Token library",
        "H3 Deck Price",
        "H4 Total in dollars and euros",
        "H3 Draw Odds",
        "H4 Lands in the opening hand",
        "H3 Simulated Opening Hands",
      ]);
    });

    // I-117 requirement 3.1: an inline width beat `max-lg:w-full`, so on a
    // phone the search tab was a 300 px column. The width now applies from
    // `lg` up only, through a class reading the player's width variable.
    it("takes the full width below lg and the player's width from lg up", async () => {
      await openSavedDeck();

      const panel = searchPanel();
      expect(panel?.style.width).toBe("");
      expect(panel).toHaveClass(
        "max-lg:w-full",
        "lg:w-[var(--search-w)]",
        "lg:min-w-[220px]",
        "lg:max-w-[520px]"
      );
    });

    it("resizes the search panel from the keyboard in 10-pixel steps and remembers the width", async () => {
      await openSavedDeck();
      const handle = screen.getByRole("button", {
        name: "Search panel width",
      });
      expect(searchPanelWidth()).toBe("300px");

      fireEvent.keyDown(handle, { key: "ArrowRight" });

      expect(searchPanelWidth()).toBe("310px");
      expect(localStorage.getItem("builder-search-panel-width")).toBe("310");

      fireEvent.keyDown(handle, { key: "ArrowLeft" });
      fireEvent.keyDown(handle, { key: "ArrowLeft" });

      expect(searchPanelWidth()).toBe("290px");
    });

    it("resizes the search panel by dragging its resize button, within 220 and 520 pixels", async () => {
      await openSavedDeck();
      const handle = screen.getByRole("button", {
        name: "Search panel width",
      });

      fireEvent.mouseDown(handle, { clientX: 300 });
      fireEvent.mouseMove(globalThis.window, { clientX: 340 });
      expect(searchPanelWidth()).toBe("340px");

      fireEvent.mouseMove(globalThis.window, { clientX: 900 });
      fireEvent.mouseUp(globalThis.window);

      expect(searchPanelWidth()).toBe("520px");
      expect(localStorage.getItem("builder-search-panel-width")).toBe("520");
    });

    /** Presses Statistics in the phone's More sheet. */
    async function showStatisticsFromMore(): Promise<void> {
      await userEvent.click(screen.getByRole("button", { name: "More" }));
      await userEvent.click(
        await screen.findByRole("button", { name: "Statistics" })
      );
    }

    it("shows one panel at a time below the md breakpoint, the deck first, chosen from the toolbar", async () => {
      await openSavedDeck();
      const searchPanel = searchMode("By Set");
      const deckPanel = screen.getByRole("button", { name: "Main (14)" });
      const statsPanel = screen.getByRole("region", { name: "Deck details" });
      expect([
        hiddenOnPhone(searchPanel),
        hiddenOnPhone(deckPanel),
        hiddenOnPhone(statsPanel),
      ]).toEqual([true, false, true]);

      await showStatisticsFromMore();
      expect([
        hiddenOnPhone(searchPanel),
        hiddenOnPhone(deckPanel),
        hiddenOnPhone(statsPanel),
      ]).toEqual([true, true, false]);

      await userEvent.click(screen.getByRole("button", { name: "Search" }));
      expect([
        hiddenOnPhone(searchPanel),
        hiddenOnPhone(deckPanel),
        hiddenOnPhone(statsPanel),
      ]).toEqual([false, true, true]);
    });

    // Was pinned as "currently marks the active mobile tab by colour only, with
    // no pressed or current state". Design audit S3 presses the active button
    // (WCAG 2.2 SC 4.1.2); the toolbar also says each panel that takes the
    // screen, the statistics included, which More opens (I-37 slice 7).
    it("says which panel is on screen, the deck first, as it changes", async () => {
      await openSavedDeck();
      const toolbar = within(
        screen.getByRole("group", { name: "Deck toolbar" })
      );
      const search = toolbar.getByRole("button", { name: "Search" });
      expect(search).toHaveAttribute("aria-pressed", "false");
      expect(toolbar.getByRole("status")).toHaveTextContent("Deck on screen");

      await showStatisticsFromMore();

      expect(search).toHaveAttribute("aria-pressed", "false");
      expect(toolbar.getByRole("status")).toHaveTextContent(
        "Statistics on screen"
      );

      await userEvent.click(search);

      expect(search).toHaveAttribute("aria-pressed", "true");
      expect(toolbar.getByRole("status")).toHaveTextContent("Search on screen");
    });
  });

  describe("the export dialog", () => {
    // The page loads the dialog on demand (I-71 slice 7). Loading its code here keeps that load
    // out of `findByRole`'s one-second wait for the dialog.
    beforeAll(() => exportModalCode.load());

    it("opens from the title bar's Export button with focus inside, and Escape closes it and gives focus back to the button", async () => {
      const user = userEvent.setup();
      await openSavedDeck();
      const exportButton = screen.getByRole("button", { name: "Export" });

      await user.click(exportButton);

      const dialog = await screen.findByRole("dialog", {
        name: "Export Options",
      });
      await waitFor(() =>
        expect(dialog.contains(document.activeElement)).toBe(true)
      );
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await waitFor(() => expect(exportButton).toHaveFocus());
    });
  });

  describe("the playtest", () => {
    // Loaded on demand as the export dialog is, so its code is loaded here for the same reason.
    beforeAll(() => playtestModalCode.load());

    it("opens from the title bar's Playtest button with the opening hand to draw, focus inside, and Escape closes it and gives focus back to the button", async () => {
      const user = userEvent.setup();
      server.use(
        http.get("/api/decks/:id/playtest-sessions", () =>
          HttpResponse.json({ sessions: [], summary: summarizeSessions([]) })
        )
      );
      await openSavedDeck();
      const playtestButton = screen.getByRole("button", { name: "Playtest" });

      await user.click(playtestButton);

      const drawHand = await screen.findByRole("button", {
        name: /draw opening hand/i,
      });
      const dialog = screen.getByRole("dialog", {
        name: "Playtest: Talrand Spells",
      });
      expect(dialog).toContainElement(drawHand);
      await waitFor(() =>
        expect(dialog.contains(document.activeElement)).toBe(true)
      );
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await waitFor(() => expect(playtestButton).toHaveFocus());
    });
  });

  describe("stats panel", () => {
    // The audit dialog arrives in a chunk of its own (I-71 slice 7). Loading it here keeps that
    // load out of `findByRole`'s one-second wait for the dialog.
    beforeAll(loadAuditDialog);

    it("opens the audit of the open deck's bracket estimate from the bracket badge, and the summary bar shows that estimate, combos not checked under ten names (I-77 2.7, 4.3)", async () => {
      await openSavedDeck();
      expect(
        within(screen.getByRole("region", { name: "Deck summary" })).getByText(
          "Commander · Bracket 1 (combos not checked)"
        )
      ).toBeInTheDocument();

      await userEvent.click(
        screen.getByRole("button", { name: "How is this estimated?" })
      );

      // The open dialog hides the rest of the page from assistive technology.
      const audit = await screen.findByRole("dialog", {
        name: "Bracket estimate audit",
      });
      expect(
        within(audit).getByText(
          "This list has 14 cards: too few cards for the heuristic part, so only the official rules above set the estimate."
        )
      ).toBeInTheDocument();
      expect(
        within(audit).getByText(/^Estimate = the floor \(1\) = 1:/)
      ).toBeInTheDocument();
      expect(within(audit).getByText(/^Incomplete audit:/)).toBeInTheDocument();
    });

    it("mounts the deck details panel, whose target bracket saves on this deck", async () => {
      await openSavedDeck();
      const details = screen.getByRole("region", { name: "Deck details" });
      expect(
        within(details).getByRole("button", {
          name: "Bracket 2: Battlecruiser",
        })
      ).toHaveAttribute("aria-pressed", "true");

      await userEvent.click(
        within(details).getByRole("button", { name: "Bracket 3: Clash" })
      );

      await waitFor(() =>
        expect(
          sent.filter(
            (request) => request.line === `PATCH /api/decks/${DECK_ID}`
          )
        ).toEqual([
          { line: `PATCH /api/decks/${DECK_ID}`, body: { targetBracket: 3 } },
        ])
      );
      expect(
        within(details).getByRole("button", { name: "Bracket 3: Clash" })
      ).toHaveAttribute("aria-pressed", "true");
    });

    it("tells the player the month's AI suggestions are used up when the server refuses with 429", async () => {
      server.use(
        http.post("/api/ai/suggest", async ({ request }) => {
          await record(request);
          return HttpResponse.json(
            aiCallDenialBody({
              code: "allowance_exhausted",
              route: "suggest",
              limit: 30,
              resetsAt: new Date("2026-12-01T00:00:00.000Z"),
            }),
            { status: 429 }
          );
        })
      );
      await openSavedDeck();

      await userEvent.click(
        await screen.findByRole("button", { name: "Analyze Deck" })
      );

      expect(
        await screen.findByText(
          "Monthly AI suggestions used up (30). They reset on December 1, 2026. Everything else keeps working."
        )
      ).toBeInTheDocument();
      expect(
        sent.filter((request) => request.line === "POST /api/ai/suggest")
      ).toHaveLength(1);
    });
  });

  describe("deck rows", () => {
    it("offers the note, printing, commander and copy controls on each row of the list view", async () => {
      await openSavedDeck();

      await userEvent.click(screen.getByRole("button", { name: "List view" }));

      expect(
        screen.getByRole("button", { name: "Add a note to Counterspell" })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", {
          name: "Change the printing of Counterspell",
        })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", {
          name: "Set Baral, Chief of Compliance as commander",
        })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Set Counterspell as commander" })
      ).not.toBeInTheDocument();
      const islands = screen.getByRole("group", { name: "Copies of Island" });
      expect(
        within(islands).getByRole("button", { name: "Add a copy of Island" })
      ).toBeEnabled();
      expect(
        within(islands).getByRole("button", { name: "Remove a copy of Island" })
      ).toBeEnabled();
    });

    // Found by the P1-12 journeys (2026-11-12): the row left the deck, but the page swapped the
    // editor for "Loading deck…" and never came back, because the store still counted the row.
    it("keeps the editor open, a card lighter, after a row is removed", async () => {
      server.use(
        http.delete("/api/decks/:id/cards/:cardId", async ({ request }) => {
          await record(request);
          return new HttpResponse(null, { status: 204 });
        })
      );
      await openSavedDeck();

      await userEvent.click(
        screen.getByRole("button", { name: "Remove Counterspell" })
      );

      await waitFor(() =>
        expect(deckApiLines()).toContain(
          `DELETE /api/decks/${DECK_ID}/cards/${COUNTERSPELL.id}`
        )
      );
      expect(screen.queryByText("Loading deck…")).not.toBeInTheDocument();
      expect(
        screen.getByRole("heading", { level: 1, name: "Talrand Spells" })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Main (13)" })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Remove Counterspell" })
      ).not.toBeInTheDocument();
    });
  });

  describe("adding a card through the printing selector", () => {
    /** The printing the search finds and the player picks. */
    const OPT_IXALAN: ScryfallCard = {
      id: "opt-xln",
      name: "Opt",
      cmc: 1,
      type_line: "Instant",
      color_identity: ["U"],
      set: "xln",
      set_name: "Ixalan",
    };
    /** Another printing of Opt, the one the player owns. */
    const OPT_ELDRAINE: ScryfallCard = {
      ...OPT_IXALAN,
      id: "opt-eld",
      set: "eld",
      set_name: "Throne of Eldraine",
    };

    // I-57 defect 1: the pick was swapped for the owned printing before it was saved.
    it(
      "saves the printing the player picked although they own another printing of the card",
      async () => {
        onTestFinished(() =>
          useCollectionStore.setState(
            useCollectionStore.getInitialState(),
            true
          )
        );
        useCollectionStore.getState().hydrateCollection([
          {
            id: "collection-row-opt",
            scryfallId: OPT_ELDRAINE.id,
            name: "Opt",
            quantity: 1,
            foil: false,
            createdAt: "2026-11-01T00:00:00.000Z",
          },
        ]);
        server.use(
          noPrintingRule,
          http.get("/api/cache/search", async ({ request }) => {
            await record(request);
            const query = new URL(request.url).searchParams.get("query") ?? "";
            const data = query.includes("Opt")
              ? { ...EMPTY_SEARCH_RESPONSE, total_cards: 1, data: [OPT_IXALAN] }
              : EMPTY_SEARCH_RESPONSE;
            return HttpResponse.json({ hit: true, data });
          }),
          http.get(SCRYFALL_SEARCH, async ({ request }) => {
            await record(request);
            return HttpResponse.json({
              ...EMPTY_SEARCH_RESPONSE,
              total_cards: 2,
              data: [OPT_IXALAN, OPT_ELDRAINE],
            });
          }),
          // Before the fix, the store looked the owned printing up here and saved it instead.
          http.get("/api/cache/cards", async ({ request }) => {
            await record(request);
            return HttpResponse.json({ hit: true, data: OPT_ELDRAINE });
          }),
          http.post("/api/decks/:id/cards", async ({ request }) => {
            await record(request);
            return HttpResponse.json(
              row("Opt", { id: "row-opt", scryfallId: "saved-printing" })
            );
          })
        );
        await openSavedDeck();

        await userEvent.type(
          screen.getByPlaceholderText("Search cards…"),
          "Opt"
        );
        await userEvent.click(
          await screen.findByRole(
            "button",
            { name: "Choose a printing of Opt" },
            { timeout: SEARCH_ROW_WAIT_MS }
          )
        );
        await userEvent.click(
          await screen.findByRole(
            "button",
            { name: "Opt — Ixalan" },
            { timeout: SEARCH_ROW_WAIT_MS }
          )
        );

        await waitFor(() =>
          expect(
            sent.filter(
              (request) => request.line === `POST /api/decks/${DECK_ID}/cards`
            )
          ).toEqual([
            {
              line: `POST /api/decks/${DECK_ID}/cards`,
              body: expect.objectContaining({ scryfallId: OPT_IXALAN.id }),
            },
          ])
        );
      },
      SEARCH_TEST_TIMEOUT_MS
    );
  });
});
