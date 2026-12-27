/**
 * A deck's builds in the builder (I-55 slice 3): the player creates one, edits it and goes back,
 * and always reads which of the two they are editing.
 *
 * Sociable: the page, the real stores and clients. The build routes are the real handlers on the
 * in-memory build store, which has the contract of the PostgreSQL one; MSW serves the rest.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { Session } from "next-auth";
import { SessionContext } from "next-auth/react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import type { ReactElement } from "react";
import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { editBuildCardsRoute } from "@/app/api/decks/[id]/builds/[buildId]/cards/build-cards-handler";
import {
  createBuild,
  deleteBuild,
  editBuild,
  listBuilds,
  readBuild,
} from "@/app/api/decks/[id]/builds/builds-handler";
import { buildScreenCode } from "@/components/builder/builds/BuildScreenSlot";
import { buildsDialogCode } from "@/components/builder/builds/BuildSwitcher";
import { pageBuilds } from "@/components/builder/builds/builds-on-page";
import { showBuild } from "@/components/builder/builds/use-shown-build";
import { quickAddPaletteCode } from "@/components/search/QuickAddPaletteSlot";
import { useToastStore } from "@/hooks/useToast";
import type { DeckBuildPorts } from "@/lib/deck/builds/deck-build-use-cases";
import {
  inMemoryDeckBuildStore,
  type InMemoryDeckBuilds,
} from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import { lookUpPastedList } from "@/lib/deck/import-printed-names";
import { useDeckStore } from "@/lib/deck/store";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { toScryfallLang } from "@/lib/scryfall/localized";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useUIStore } from "@/lib/ui/store";
import { aLegalityVerdict } from "@/test/builders/legality";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import BuilderPage from "./page";

const DECK_ID = "atraxa";
const PLAYER_ID = "player-1";
const PLAYER: Session = {
  user: { id: PLAYER_ID, name: "Player" },
  expires: "2099-01-01T00:00:00.000Z",
};
const REMORA = aScryfallCard({
  id: "00000000-0000-4000-8000-0000000000aa",
  name: "Mystic Remora",
  type_line: "Enchantment",
});

const row = (name: string, quantity = 1, typeLine = "Artifact") => ({
  notes: null,
  ...newDeckCard(name, {
    quantity,
    typeLine,
    scryfallId: `00000000-0000-4000-8000-${String(name.length).padStart(12, "0")}`,
  }),
  id: `row-${name}`,
  deckId: DECK_ID,
});
const MAIN = [
  row("Forest", 6, "Basic Land — Forest"),
  row("Rhystic Study"),
  row("Sol Ring"),
];

const api = createInMemoryDeckApi();
let builds: InMemoryDeckBuilds;

const lookUpList: DeckBuildPorts["lookUpList"] = (list, locale) =>
  lookUpPastedList(list, toScryfallLang(locale));

const ports = {
  get store() {
    return builds.store;
  },
  lookUpList,
  printingsByRule: async () => new Map(),
  requireAuth: async () => ({
    session: {
      user: {
        id: PLAYER_ID,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        onboardingDone: true,
      },
    },
  }),
  writeBudget: async () => ({ allowed: true, retryAfterMs: 0 }) as const,
  listBudget: async () => ({ allowed: true, retryAfterMs: 0 }) as const,
  cardsBudget: async () => ({ allowed: true, retryAfterMs: 0 }) as const,
};

type Ids = { id: string; buildId: string };
const inDeck = ({ id }: Pick<Ids, "id">) => ({
  params: Promise.resolve({ id }),
});
const ofBuild = ({ id, buildId }: Ids) => ({
  params: Promise.resolve({ id, buildId }),
});
const CARDS_ROUTE = "/api/decks/:id/builds/:buildId/cards";

const server = setupMsw(
  http.get<Pick<Ids, "id">>("/api/decks/:id/builds", ({ request, params }) =>
    listBuilds(ports)(request, inDeck(params))
  ),
  http.post<Pick<Ids, "id">>("/api/decks/:id/builds", ({ request, params }) =>
    createBuild(ports)(request, inDeck(params))
  ),
  http.get<Ids>("/api/decks/:id/builds/:buildId", ({ request, params }) =>
    readBuild(ports)(request, ofBuild(params))
  ),
  http.patch<Ids>("/api/decks/:id/builds/:buildId", ({ request, params }) =>
    editBuild(ports)(request, ofBuild(params))
  ),
  http.delete<Ids>("/api/decks/:id/builds/:buildId", ({ request, params }) =>
    deleteBuild(ports)(request, ofBuild(params))
  ),
  http.patch<Ids>(CARDS_ROUTE, ({ request, params }) =>
    editBuildCardsRoute(ports)(request, ofBuild(params))
  ),
  http.post("/api/printings/resolve", () =>
    HttpResponse.json({ hasRule: false, printings: [] })
  ),
  http.post("https://api.scryfall.com/cards/collection", () =>
    HttpResponse.json({ data: [], not_found: [] })
  ),
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json({ object: "error", status: 404 }, { status: 404 })
  ),
  ...deckApiHandlers(api),
  http.get("/api/decks/:id/legality", () =>
    HttpResponse.json(aLegalityVerdict())
  ),
  http.get("/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  ),
  http.get("/api/search/translate", () =>
    HttpResponse.json({ available: false })
  ),
  http.get("/api/meta/:slug/history", () =>
    HttpResponse.json({ report: null, snapshotCount: 0, windowDays: 90 })
  )
);

beforeAll(async () => {
  await buildsDialogCode.load();
  await buildScreenCode.load();
  await quickAddPaletteCode.load();
});

beforeEach(() => {
  api.reset();
  api.seedDeck(emptyApiDeck(DECK_ID, "Atraxa counters"));
  builds = inMemoryDeckBuildStore({
    userId: PLAYER_ID,
    deckId: DECK_ID,
    name: "Atraxa counters",
    format: "commander",
    cards: MAIN,
  });
  localStorage.clear();
  window.history.replaceState(null, "", "/en/builder/atraxa");
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useUIStore.setState(useUIStore.getInitialState(), true);
  useToastStore.setState({ toasts: [] });
  pageBuilds.entries.setState({}, true);
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
});

const openPage = (session: Session | null = PLAYER) =>
  renderPage(<BuilderPage />, session);

function renderPage(page: ReactElement, session: Session | null = PLAYER) {
  const router = {
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  };
  const deckId = session ? DECK_ID : "guest";
  return renderWithProviders(
    <AppRouterContext.Provider value={router}>
      <PathParamsContext.Provider value={{ locale: "en", deckId }}>
        {page}
      </PathParamsContext.Provider>
    </AppRouterContext.Provider>,
    { session }
  );
}

const switcher = () =>
  screen.findByRole("button", {
    name: "Main build: see the builds of this deck",
  });
const banner = (name: string) =>
  screen.findByRole("heading", {
    level: 1,
    name: `You are editing the build “${name}”`,
  });

/** Opens the page, then a new build with the main build's cards. */
async function openNewBuild(name = "Table B2") {
  const user = userEvent.setup();
  openPage();
  await user.click(await switcher());
  const dialog = await screen.findByRole("dialog");
  await user.type(await within(dialog).findByLabelText("Name"), name);
  await user.click(
    within(dialog).getByRole("button", { name: "Create the build" })
  );
  await banner(name);
  return user;
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const storedChanges = async () => {
  const deck = { userId: PLAYER_ID, deckId: DECK_ID };
  const [summary] = (await builds.store.list(deck))?.builds ?? [];
  if (!summary) return null;
  const build = await builds.store.find({ ...deck, buildId: summary.id });
  return build?.changes.map(({ change }) =>
    change.target === "line"
      ? `${change.value?.quantity ?? 0} ${change.name}`
      : change.slot
  );
};

describe("creating a build", () => {
  it("opens it, says what it is, and keeps the main build's tools away", async () => {
    await openNewBuild();

    expect(
      screen.getByText(/The main build of Atraxa counters does not change/)
    ).toBeInTheDocument();
    expect(window.location.search).toBe("?build=table-b2");
    expect(screen.queryByRole("button", { name: "Export" })).toBeNull();
    expect(
      screen.getByText(/^Statistics, legality, bracket, price/)
    ).toBeInTheDocument();
    expect(document.activeElement).toHaveTextContent("You are editing");
  });

  it("names the cards of a pasted list it does not know, and creates nothing", async () => {
    const user = userEvent.setup();
    openPage();
    await user.click(await switcher());
    const dialog = await screen.findByRole("dialog");
    await user.type(await within(dialog).findByLabelText("Name"), "Budget");
    await user.click(within(dialog).getByLabelText("A list I paste"));
    await user.click(within(dialog).getByLabelText("Card list"));
    await user.paste("1 Sol Rign");
    await user.click(
      within(dialog).getByRole("button", { name: "Create the build" })
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Cards the site does not know: Sol Rign"
    );
    expect(within(dialog).getByLabelText("Card list")).toHaveValue(
      "1 Sol Rign"
    );
    expect(await storedChanges()).toBeNull();
  });

  it("asks for a name, and for a list", async () => {
    const user = userEvent.setup();
    openPage();
    await user.click(await switcher());
    const dialog = await screen.findByRole("dialog");
    const create = await within(dialog).findByRole("button", {
      name: "Create the build",
    });
    await user.click(create);
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Give the build a name."
    );

    await user.type(within(dialog).getByLabelText("Name"), "Budget");
    await user.click(within(dialog).getByLabelText("A list I paste"));
    await user.click(create);
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Paste a list of cards."
    );
  });

  it("says when the main build changed meanwhile, then creates from the new one", async () => {
    const user = userEvent.setup();
    openPage();
    await user.click(await switcher());
    const dialog = await screen.findByRole("dialog");
    await user.type(await within(dialog).findByLabelText("Name"), "Budget");
    builds.setCards(MAIN.slice(0, 2));
    const create = within(dialog).getByRole("button", {
      name: "Create the build",
    });
    await user.click(create);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "The main build changed in the meantime"
    );

    await user.click(create);
    await banner("Budget");
    expect(screen.queryByText("Sol Ring")).toBeNull();
  });
});

describe("editing a build", () => {
  it("marks what differs in words, stores it, and leaves the main build as it was", async () => {
    const user = await openNewBuild();

    await user.click(button("Remove one Forest"));
    expect(screen.getByText("Main build: 6 copies")).toBeInTheDocument();
    await user.click(button("Remove one Sol Ring"));
    expect(button("Remove one Forest")).toBeInTheDocument();
    expect(screen.getByText("Out of this build (1)")).toBeInTheDocument();
    // The button left with its line: the keyboard stays with the cards.
    await waitFor(() =>
      expect(document.activeElement).toHaveTextContent("Main deck (6)")
    );

    await screen.findByText("All changes saved");
    expect(await storedChanges()).toEqual(["5 Forest", "0 Sol Ring"]);

    await user.click(button("Go to the main build"));
    await waitFor(async () => expect(await switcher()).toHaveFocus());
    expect(window.location.search).toBe("");
    expect(api.updateDeck).not.toHaveBeenCalled();
  });

  it("puts a card back, follows the main build again, and undoes", async () => {
    const user = await openNewBuild();
    await user.click(button("Remove one Forest"));
    await user.click(button("Remove one Sol Ring"));

    await user.click(screen.getByText("Out of this build (1)"));
    await user.click(button("Put Sol Ring back"));
    expect(button("Remove one Sol Ring")).toBeInTheDocument();
    await user.click(button("Forest: as in the main build"));
    expect(screen.queryByText("Main build: 6 copies")).toBeNull();

    await user.keyboard("{Control>}z{/Control}");
    expect(screen.getByText("Main build: 6 copies")).toBeInTheDocument();
    await user.click(button("Undo"));
    await user.click(button("Undo"));
    await user.click(button("Undo"));
    expect(button("Undo")).toHaveAttribute("aria-disabled", "true");
    expect(
      screen.getByText(/Same cards as the main build/)
    ).toBeInTheDocument();
    await screen.findByText("All changes saved");
    expect(await storedChanges()).toEqual([]);
  });

  it("adds a searched card to the build and says where it went", async () => {
    server.use(
      http.get("/api/cache/search", () =>
        HttpResponse.json({
          hit: true,
          data: { ...EMPTY_SEARCH_RESPONSE, total_cards: 1, data: [REMORA] },
        })
      )
    );
    const user = await openNewBuild();
    await user.click(button("Add a card"));
    const palette = await screen.findByRole("dialog", { name: "Quick add" });
    await user.type(within(palette).getByRole("combobox"), "remora");
    await within(palette).findByRole("option", { name: /Mystic Remora/ });
    await user.keyboard("{Enter}");

    expect(
      await within(palette).findByText(
        "Added Mystic Remora to the build “Table B2” (Main deck)."
      )
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(await screen.findByText("Added in this build")).toBeInTheDocument();
    await waitFor(async () =>
      expect(await storedChanges()).toEqual(["1 Mystic Remora"])
    );
  });

  it("shows only what differs when asked", async () => {
    const user = await openNewBuild();
    await user.click(button("Remove one Forest"));

    await user.click(screen.getByRole("button", { name: "Differences only" }));

    expect(screen.getByText("Forest")).toBeInTheDocument();
    expect(screen.queryByText("Sol Ring")).toBeNull();
  });

  it("refuses a second copy in words, and changes nothing", async () => {
    const user = await openNewBuild();
    await user.click(button("Add one Sol Ring"));

    expect(useToastStore.getState().toasts).toMatchObject([
      { message: "The deck cannot have more copies of Sol Ring." },
    ]);
    expect(await storedChanges()).toEqual([]);
  });
});

describe("a build that is not saved", () => {
  it("keeps the edit, says why, and saves it when asked", async () => {
    const user = await openNewBuild();
    server.use(http.patch(CARDS_ROUTE, () => HttpResponse.error()));
    await user.click(button("Remove one Sol Ring"));

    expect(
      await screen.findByText(/^Your last changes to this build are not saved/)
    ).toBeInTheDocument();
    expect(screen.getByText("Not saved yet")).toBeInTheDocument();
    const leaving = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);

    server.resetHandlers();
    await user.click(button("Try again"));
    await screen.findByText("All changes saved");
    expect(await storedChanges()).toEqual(["0 Sol Ring"]);
  });

  it("tells a player who went back to the main build, and sends the edit to its build", async () => {
    const user = await openNewBuild();
    let isDown = true;
    server.use(
      http.patch<Ids>(CARDS_ROUTE, ({ request, params }) =>
        isDown
          ? HttpResponse.error()
          : editBuildCardsRoute(ports)(request, ofBuild(params))
      )
    );
    await user.click(button("Remove one Sol Ring"));
    await user.click(button("Go to the main build"));

    await waitFor(() =>
      expect(useToastStore.getState().toasts).toMatchObject([
        { message: { key: "deck.sync.buildNotSaved" } },
      ])
    );
    isDown = false;
    window.dispatchEvent(new Event("online"));
    await waitFor(async () =>
      expect(await storedChanges()).toEqual(["0 Sol Ring"])
    );
  });

  it("asks what to do when the main build changed, and loses nothing", async () => {
    const user = await openNewBuild();
    builds.setCards([...MAIN, row("Arcane Signet")]);
    await user.click(button("Remove one Sol Ring"));

    expect(
      await screen.findByText(/^The main build changed in the meantime/)
    ).toBeInTheDocument();
    expect(screen.getByText("Arcane Signet")).toBeInTheDocument();
    expect(screen.getByText("Out of this build (1)")).toBeInTheDocument();
    expect(await storedChanges()).toEqual([]);

    await user.click(button("Save my changes"));
    await waitFor(async () =>
      expect(await storedChanges()).toEqual(["0 Sol Ring"])
    );
  });
});

describe("a change the main build overtook", () => {
  it("is shown apart, and dropped only once the player confirms", async () => {
    const user = await openNewBuild();
    await user.click(button("Remove one Forest"));
    await screen.findByText("All changes saved");
    builds.setCards([row("Forest", 9, "Basic Land — Forest")]);
    await user.click(button("Go to the main build"));
    showBuild("table-b2");

    expect(
      await screen.findByText(
        "Forest (Main deck). Your change: 5 copies. Main build now: 9 copies."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remove one Forest" })
    ).toBeNull();

    await user.click(button("Forest: keep the main build’s"));
    await user.click(button("Drop my change"));
    await waitFor(async () => expect(await storedChanges()).toEqual([]));
    expect(button("Remove one Forest")).toBeInTheDocument();
  });
});

describe("the list of builds", () => {
  it("renames a build and deletes the one on screen, back on the main build", async () => {
    const user = await openNewBuild();
    await user.click(button("Change build"));
    const dialog = await screen.findByRole("dialog");
    await user.click(
      await within(dialog).findByRole("button", { name: "Rename Table B2" })
    );
    const field = within(dialog).getByLabelText("New name of Table B2");
    await user.clear(field);
    await user.type(field, "Shop night{Enter}");
    await user.click(
      await within(dialog).findByRole("button", { name: "Delete Shop night" })
    );
    await user.click(
      await screen.findByRole("button", { name: "Delete the build" })
    );

    expect(await switcher()).toBeInTheDocument();
    expect(window.location.search).toBe("");
    expect(await storedChanges()).toBeNull();
  });

  it("says when the builds cannot be read, and the deck goes on", async () => {
    server.use(
      http.get("/api/decks/:id/builds", () =>
        HttpResponse.json({ error: "Internal error" }, { status: 500 })
      )
    );
    const user = userEvent.setup();
    openPage();
    await user.click(await switcher());

    expect(
      await screen.findByText(/^The builds could not be loaded/)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Create the build" })
    ).toBeNull();
  });
});

describe("where the button is", () => {
  it("leaves the title bar to the deck's name and its actions", async () => {
    openPage();
    const title = await screen.findByRole("heading", {
      level: 1,
      name: "Atraxa counters",
    });

    expect(title.parentElement).not.toContainElement(await switcher());
  });

  it("is there before the session is known, so that nothing moves once it is", async () => {
    renderPage(
      <SessionContext.Provider
        value={{ data: null, status: "loading", update: async () => null }}
      >
        <BuilderPage />
      </SessionContext.Provider>
    );

    expect(await switcher()).toBeInTheDocument();
  });
});

describe("a session that ended", () => {
  it("is named in the list of builds", async () => {
    server.use(
      http.get("/api/decks/:id/builds", () =>
        HttpResponse.json({ error: "Unauthorized" }, { status: 401 })
      )
    );
    const user = userEvent.setup();
    openPage();
    await user.click(await switcher());

    expect(await screen.findByText(/^You are signed out/)).toBeInTheDocument();
  });
});

describe("who has builds", () => {
  it("shows no build control to a guest, even at a build's address", async () => {
    window.history.replaceState(null, "", "/en/builder/guest?build=table-b2");
    openPage(null);

    await screen.findAllByRole("button");
    expect(screen.queryByRole("button", { name: /Main build/ })).toBeNull();
    expect(screen.queryByText(/You are editing the build/)).toBeNull();
  });

  it("says when the address names no build of the deck", async () => {
    window.history.replaceState(null, "", "/en/builder/atraxa?build=nowhere");
    openPage();

    expect(
      await screen.findByText(/^This deck has no build at this address/)
    ).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(button("Go to the main build"));
    expect(await switcher()).toBeInTheDocument();
  });
});
